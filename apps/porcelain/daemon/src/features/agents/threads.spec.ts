import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { threadStartedSchema, threadStarterSchema } from "@porcelain/contracts";
import { expect, onTestFinished, test, vi } from "vitest";
import { claudeChecks, temporaryFolder, testDaemon, testRepository } from "../../testing.ts";
import { threadsInT3 } from "./threads.ts";

const providerInstances = {
  claudeAgent: { driver: "claudeAgent" },
  claude_work: { driver: "claudeAgent", config: { homePath: "~/.claude-work" } },
  claude_off: { driver: "claudeAgent", enabled: false, config: { homePath: "~/.claude-off" } },
  codex: { driver: "codex" },
};
const used = (providerInstanceId: string, model: string, day: number) => ({
  providerInstanceId,
  model,
  updatedAt: `2026-01-0${day}T12:00:00.000Z`,
});
const threads = [
  used("claudeAgent", "claude-opus-9", 1),
  used("claude_work", "claude-opus-9", 2),
  used("claude_work", "claude-sonnet-9", 3),
];

async function project() {
  const home = temporaryFolder();
  for (const folder of ["bin", "t3/userdata", ".claude-work", ".claude-off"]) {
    mkdirSync(join(home, folder), { recursive: true });
  }
  writeFileSync(join(home, "t3/userdata/settings.json"), JSON.stringify({ providerInstances }));
  writeFileSync(join(home, "threads.json"), JSON.stringify(threads));
  const t3 = join(home, "bin/t3");
  writeFileSync(
    t3,
    `#!/bin/sh
if [ "$2" = list ]; then cat "${home}/threads.json"; exit; fi
printf '%s\\n' "$@" > "${home}/started"
cat >> "${home}/started"
`,
  );
  chmodSync(t3, 0o755);
  vi.stubEnv("HOME", home);
  vi.stubEnv("T3CODE_HOME", join(home, "t3"));
  vi.stubEnv("CLAUDE_CONFIG_DIR", undefined);
  vi.stubEnv("PATH", `${join(home, "bin")}:/usr/bin:/bin`);
  onTestFinished(() => void vi.unstubAllEnvs());
  const { root } = testRepository();
  const { call, review } = testDaemon({ threads: threadsInT3 });
  const { projectId } = await review(root);
  const at = `/projects/${projectId}/threads`;
  return {
    root,
    choose: (change: object) => call("PUT", `/projects/${projectId}`, change),
    starter: async () => threadStarterSchema.parse(await (await call("GET", at)).json()).starter,
    start: async () =>
      threadStartedSchema.parse(
        await (
          await call("POST", at, { title: "--Forms", text: "Look\ninto it", changesCode: true })
        ).json(),
      ).started,
    started: () => readFileSync(join(home, "started"), "utf8").split("\n"),
  };
}

test("a thread starts only with the account and model that the project has", async () => {
  const { root, choose, starter, start, started } = await project();
  expect(await starter()).toEqual({ agent: "claude", model: "claude-opus-9", folder: null });
  const checker = { ...claudeChecks, model: "opus", effort: "high" };
  await choose({ claudeFolder: "~/.claude-work", checker });
  const work = { agent: "claude", model: "claude-opus-9", folder: "~/.claude-work" };
  expect(await starter()).toEqual(work);
  expect(await start()).toBe(true);
  expect(started()).toEqual([
    "thread",
    "start",
    "--title=--Forms",
    "--provider=claude_work",
    "--model=claude-opus-9",
    "--worktree=HEAD",
    "--option=effort=high",
    root,
    "-",
    "Look",
    "into it",
  ]);
});

test.each([
  { claudeFolder: "~/.claude-off" },
  { checker: { ...claudeChecks, model: "haiku" } },
  { checker: { ...claudeChecks, agent: "codex" } },
])("no thread starts when T3 Code doesn't have %o", async (change) => {
  const { choose, starter, start } = await project();
  await choose(change);
  expect(await starter()).toBeNull();
  expect(await start()).toBe(false);
});
