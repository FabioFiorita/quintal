import { spawn } from "node:child_process";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { changesSchema, projectsSchema, topicSchema } from "@porcelain/contracts";
import { expect, onTestFinished, test, vi } from "vitest";
import { commands } from "./cli/commands.ts";
import { tokenIn } from "./config.ts";
import { temporaryFolder, testRepository } from "./testing.ts";

const cli = fileURLToPath(new URL("cli.ts", import.meta.url));

function porcelain(dataDir: string, ...args: string[]) {
  const child = spawn(process.execPath, [cli, ...args], {
    env: { ...process.env, PORCELAIN_DATA_DIR: dataDir },
    stdio: ["ignore", "pipe", "pipe"],
  });
  onTestFinished(() => void child.kill());
  const printed = { text: "" };
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8").on("data", (text: string) => void (printed.text += text));
  }
  return { child, printed };
}

async function savedTopic(root: string) {
  const dataDir = temporaryFolder();
  const daemon = porcelain(dataDir, "daemon", "start", "--port", "0");
  await once(daemon.child.stdout, "data");
  const { url } = JSON.parse(daemon.printed.text) as { url: string };
  vi.stubEnv("PORCELAIN_DATA_DIR", dataDir);
  onTestFinished(() => void vi.unstubAllEnvs());
  const run = async (line: string) => {
    const [group, action, ...args] = line.split(" ");
    return commands[`${group} ${action}`]?.run(args);
  };
  const saved = topicSchema.parse(
    await run(`topic upsert --slug limit --title Limit --worktree ${root} --base main`),
  );
  return { dataDir, url, run, id: saved.id, projectId: saved.projectId };
}

test("starting prints where it answers, and only the token command writes the token out", async () => {
  const dataDir = temporaryFolder();
  const token = tokenIn(dataDir);
  const daemon = porcelain(dataDir, "daemon", "start", "--port", "0");
  await once(daemon.child.stdout, "data");
  const { url, ...started } = JSON.parse(daemon.printed.text) as { url: string };
  expect(started).toEqual({
    status: "running",
    host: "127.0.0.1",
    port: Number(new URL(url).port),
    dataDir,
  });
  const headers = { authorization: `Bearer ${token}` };
  expect((await fetch(`${url}/api/projects`, { headers })).status).toBe(200);
  const asked = porcelain(dataDir, "token");
  await once(asked.child, "close");
  expect(asked.printed.text).toContain(`${url}/#token=${token}`);
  const phone = porcelain(dataDir, "phone");
  await once(phone.child, "close");
  expect(phone.printed.text).toContain("▄");
  expect(phone.printed.text).toContain("Only this machine can open this address");
  expect(phone.printed.text).not.toContain(token);
  daemon.child.kill();
  await once(daemon.child, "close");
  expect(daemon.printed.text).not.toContain(token);
});

test("resetting a review leaves no file marked, committed or not", async () => {
  const { root, write } = testRepository();
  write("docs/new.md", "one\n");
  const { dataDir, url, run, id } = await savedTopic(root);
  const headers = {
    authorization: `Bearer ${tokenIn(dataDir)}`,
    "content-type": "application/json",
  };
  const at = `${url}/api/topics/${id}/changes`;
  const read = async (scope: string) => {
    const answer = await fetch(`${at}?scope=${scope}`, { headers });
    return changesSchema.parse(await answer.json()).files;
  };
  for (const scope of ["topic", "working"]) {
    const files = (await read(scope)).map(({ path, fingerprint }) => ({ path, fingerprint }));
    const body = JSON.stringify({ scope, reviewed: true, files });
    await fetch(`${at}/reviewed`, { method: "PUT", headers, body });
  }
  const marked = async () =>
    [...(await read("topic")), ...(await read("working"))].filter(({ reviewed }) => reviewed);
  expect(await marked()).toHaveLength(3);
  expect(await run("reviews reset --topic limit")).toEqual({ reset: 3 });
  expect(await marked()).toEqual([]);
});

test("showing the groups lists each file once, and says when nobody grouped them", async () => {
  const { root, commit } = testRepository();
  commit("Name the wait", { "src/wait.ts": "2\n", "src/wait.spec.ts": "2\n", "src/a.ts": "2\n" });
  const { run } = await savedTopic(root);
  const show = () => run("groups show --topic limit");
  const paths = ["src/a.ts", "src/retry.ts", "src/wait.spec.ts", "src/wait.ts"];
  expect(await show()).toEqual({ groups: [], other: paths });
  const wait = { title: "Wait", summary: "Waits less.", core: ["src/wait.ts"], repeats: [] };
  const limit = { title: "Limit", summary: "Tries less.", core: ["src/retry.ts"], repeats: [] };
  const group = { ...limit, sections: [wait], supporting: ["src/wait.spec.ts"], evidence: [] };
  const file = join(temporaryFolder(), "groups.json");
  writeFileSync(file, JSON.stringify([group]));
  await run(`groups set --topic limit --from-json ${file}`);
  expect(await show()).toEqual({
    groups: [{ ...group, files: 3, supportingFiles: 1 }],
    other: ["src/a.ts"],
    madeBy: null,
    story: null,
    surprises: null,
    current: true,
  });
});

test("a handed-over topic knows its agent and its reason, and keeps both when another one updates it", async () => {
  const { root } = testRepository();
  for (const name of ["T3CODE_THREAD_ID", "ORCA_AGENT_SESSION_ID", "ORCA_TERMINAL_HANDLE"]) {
    vi.stubEnv(name, "");
  }
  vi.stubEnv("CODEX_THREAD_ID", "");
  vi.stubEnv("CLAUDE_CODE_SESSION_ID", "session-1");
  const { run, id } = await savedTopic(root);
  const update = async (more = "") =>
    topicSchema.parse(await run(`topic upsert --project repo --slug limit${more}`));
  const claude = { kind: "cli", runsIn: "claude", threadId: "session-1" };
  const request = join(temporaryFolder(), "request.md");
  writeFileSync(request, "Make it fast.");
  const handed = await update(` --why Slow --now Fast --asked ${request}`);
  expect(handed.agentTarget).toEqual(claude);
  vi.stubEnv("CODEX_THREAD_ID", "thread-1");
  expect(await update()).toMatchObject({
    agentTarget: claude,
    story: { why: "Slow", now: "Fast" },
    asked: "Make it fast.",
  });
  const later = await run(
    "topic upsert --project repo --slug later --title Later --after limit --draft",
  );
  expect(later).toMatchObject({ after: id, draft: true });
  expect(await run("topic upsert --project repo --slug later")).toMatchObject({
    after: id,
    draft: false,
  });
  expect((await update(" --codex-thread thread-1")).agentTarget).toEqual({
    kind: "codex",
    threadId: "thread-1",
  });
  expect(await run(`comments check --topic ${id}`)).toBe('Nothing in "Limit" waits for you.');
});

test("a project appears with its repository's first review, whichever worktree it comes from", async () => {
  const { root, git } = testRepository();
  const worktree = join(root, "..", "worktree");
  git("worktree", "add", "--quiet", "-b", "other", worktree, "main");
  const { dataDir, url, run, projectId } = await savedTopic(worktree);
  const upsert = async (line: string) => topicSchema.parse(await run(`topic upsert ${line}`));
  vi.spyOn(process, "cwd").mockReturnValue(join(root, "src"));
  const here = await upsert("--slug here --title Here");
  expect(here).toMatchObject({ projectId, worktreePath: root, branch: "feature" });
  expect(await upsert("--slug limit --title Limits")).toMatchObject({ worktreePath: worktree });
  expect(await upsert("--project Harbor --slug named --title Named")).toMatchObject({ projectId });

  const headers = { authorization: `Bearer ${tokenIn(dataDir)}` };
  const { projects } = projectsSchema.parse(
    await (await fetch(`${url}/api/projects`, { headers })).json(),
  );
  expect(projects).toMatchObject([{ name: "repo", repoPath: root, defaultBranch: "main" }]);

  const { root: twin } = testRepository();
  await expect(upsert(`--slug twin --title Twin --worktree ${twin}`)).rejects.toThrow("--project");
  const named = await upsert(`--project Twin --slug twin --title Twin --worktree ${twin}`);
  expect(named.projectId).not.toBe(projectId);
});
