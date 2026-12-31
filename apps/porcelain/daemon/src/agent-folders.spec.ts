import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  changesSchema,
  claimChecksSchema,
  lookedSchema,
  deliverySchema,
  projectSchema,
  unreviewedSchema,
  type AgentTarget,
  type ChangeProject,
  type Checker,
} from "@porcelain/contracts";
import { beforeEach, expect, test, vi } from "vitest";
import { deliverToAgent } from "./features/agents/deliver.ts";
import { findInstalledBuilders } from "./features/asking/builders.ts";
import { askInstalledChecker } from "./features/claims/checker.ts";
import { limitClaim, temporaryFolder, testDaemon, testRepository } from "./testing.ts";

let home = "";
const own = (agent: Checker) => join(home, `.${agent}`);
const work = (agent: Checker) => join(home, `.${agent}-work`);

const answer = {
  verdict: "proven",
  why: "The line says 3.",
  citations: limitClaim.citations.map((cited) => ({ ...cited, note: "The limit." })),
  samples: [],
  areas: [],
  lines: [],
};
const everyAnswer = { ...answer, is_error: false, structured_output: answer };

function command(name: string, script: string) {
  const file = join(home, "bin", name);
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
}

function chat(folder: string, repository: string, id: string) {
  const at = join(folder, "projects", repository.replace(/[^a-z0-9]/gi, "-"));
  mkdirSync(at, { recursive: true });
  writeFileSync(join(at, `${id}.jsonl`), '{"entrypoint":"cli","gitBranch":"later"}\n');
}

function ran() {
  const calls = join(home, "calls");
  const lines = existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n") : [];
  rmSync(calls, { force: true });
  return new Set(lines);
}

beforeEach(() => {
  home = temporaryFolder();
  mkdirSync(join(home, "bin"));
  vi.stubEnv("HOME", home);
  vi.stubEnv("PATH", `${join(home, "bin")}:/usr/bin:/bin`);
  for (const name of ["CLAUDE_CONFIG_DIR", "CODEX_HOME"]) vi.stubEnv(name, undefined);
  for (const name of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY"]) {
    vi.stubEnv(name, "somebody-elses-key");
  }
  vi.spyOn(console, "error").mockImplementation(() => {});
  writeFileSync(join(home, "answer.json"), JSON.stringify(everyAnswer));
  command(
    "claude",
    `folder="\${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
echo "claude $1 in $folder \${ANTHROPIC_API_KEY:-as signed in}" >> "$HOME/calls"
case "$1" in agents) echo "[]";; --print) cat "$HOME/answer.json";; esac`,
  );
  command(
    "codex",
    `folder="\${CODEX_HOME:-$HOME/.codex}"
echo "codex $1 in $folder \${OPENAI_API_KEY:-as signed in}" >> "$HOME/calls"
for one in "$@"; do
  case "$one" in --output-last-message=*) cp "$HOME/answer.json" "\${one#*=}";; esac
done`,
  );
  for (const agent of ["claude", "codex"] as const) {
    for (const folder of [own(agent), work(agent)]) mkdirSync(folder);
  }
  return () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  };
});

const chats = {
  claude: { kind: "cli", runsIn: "claude", threadId: "session-1" },
  codex: { kind: "codex", threadId: "thread-1" },
} as const;

async function reviewed(agentTarget: AgentTarget) {
  const { root, commit } = testRepository();
  let commits = 0;
  const pullRequest = {
    number: 7,
    title: "Later",
    url: "https://github.example/harbor/pull/7",
    isDraft: false,
    headRefName: "later",
    baseRefName: "main",
    createdAt: "2026-01-05T12:00:00.000Z",
  };
  const { call, review } = testDaemon({
    askChecker: askInstalledChecker,
    deliver: deliverToAgent,
    findBuilders: findInstalledBuilders,
    listPullRequests: async (_root, state) => (state === "open" ? [pullRequest] : []),
  });
  const { id, projectId, slug } = await review(root);
  const at = `/topics/${id}`;
  await call("POST", "/topics", { projectId, slug, agentTarget });
  await call("POST", `${at}/claims`, { claims: [limitClaim] });
  chat(own("claude"), root, "own-chat");
  chat(work("claude"), root, "work-chat");
  const read = async () => changesSchema.parse(await (await call("GET", `${at}/changes`)).json());

  async function everything() {
    commit("Write today down", { "docs/today.md": `${commits++}\n` });
    const recheck = { claimIds: [limitClaim.id] };
    const checked = await (await call("POST", `${at}/claims/recheck`, recheck)).json();
    const looks = [
      await call("POST", `/projects/${projectId}/samples`, { area: "retries" }),
      await call("POST", `${at}/samples`),
    ];
    const groups = [{ title: "Limit", core: ["src/retry.ts"] }];
    await call("PUT", `${at}/changes/groups`, { groups });
    await vi.waitFor(async () => expect((await read()).related?.reading).toBe(false));
    const sent = await (await call("POST", `${at}/ask`)).json();
    const found = await (await call("GET", `/projects/${projectId}/unreviewed`)).json();
    return {
      silent: [
        ...claimChecksSchema.parse(checked).results,
        ...(await Promise.all(looks.map(async (one) => lookedSchema.parse(await one.json())))),
        (await read()).related,
      ].map((answer) => answer?.silentFolder),
      sent: deliverySchema.parse(sent).status,
      chats: unreviewedSchema
        .parse(found)
        .changes.flatMap(({ builders }) => builders.map(({ agent }) => agent.threadId)),
      ran: ran(),
    };
  }

  return {
    call,
    everything,
    choose: (change: ChangeProject) => call("PUT", `/projects/${projectId}`, change),
  };
}

test.each([
  { agent: "claude", runs: ["--print", "agents", "--bg"], found: ["work-chat"] },
  { agent: "codex", runs: ["exec", "app-server", "queue"], found: [] },
] as const)(
  "a project with its own $agent folder runs only from it, and says so when nothing answers",
  async ({ agent, runs, found }) => {
    const { choose, everything } = await reviewed(chats[agent]);
    const folder = `~/.${agent}-work`;
    const typo = await choose({ [`${agent}Folder`]: `${folder}k` });
    expect(await typo.json()).toEqual({ error: "missing_folder", detail: `${folder}k` });
    const chosen = projectSchema.parse(
      await (await choose({ [`${agent}Folder`]: ` ${folder} ` })).json(),
    );
    expect(chosen[`${agent}Folder`]).toBe(folder);
    const fromWork = new Set(runs.map((what) => `${agent} ${what} in ${work(agent)} as signed in`));
    expect(await everything()).toEqual({
      silent: Array.from({ length: 4 }),
      sent: "delivered",
      chats: found,
      ran: fromWork,
    });

    writeFileSync(join(home, "answer.json"), '{"is_error":true}');
    const silent = Array.from({ length: 4 }, () => folder);
    expect(await everything()).toMatchObject({ silent, ran: fromWork });
  },
);

test("a project with both folders asks Codex only when Claude Code doesn't answer", async () => {
  const { choose, everything } = await reviewed(chats.codex);
  await choose({ claudeFolder: own("claude"), codexFolder: "~/.codex-work/" });
  const claude = `claude --print in ${own("claude")} as signed in`;
  const codex = (what: string) => `codex ${what} in ${work("codex")} as signed in`;
  const sent = [codex("app-server"), codex("queue")];
  expect((await everything()).ran).toEqual(new Set([claude, ...sent]));
  writeFileSync(join(home, "answer.json"), '{"is_error":true}');
  expect(await everything()).toMatchObject({
    silent: Array.from({ length: 4 }, () => `${own("claude")}, ~/.codex-work/`),
    ran: new Set([claude, codex("exec"), ...sent]),
  });
});

test("a project where nobody chose uses what the computer has", async () => {
  const { choose, everything } = await reviewed(chats.claude);
  await choose({ claudeFolder: null, codexFolder: null });
  const asked = ["--print", "agents", "--bg"].map(
    (what) => `claude ${what} in ${own("claude")} somebody-elses-key`,
  );
  expect(await everything()).toMatchObject({
    sent: "delivered",
    chats: ["own-chat"],
    ran: new Set(asked),
  });
  writeFileSync(join(home, "answer.json"), '{"is_error":true}');
  expect(await everything()).toMatchObject({
    silent: Array.from({ length: 4 }),
    ran: new Set([...asked, `codex exec in ${own("codex")} somebody-elses-key`]),
  });
});
