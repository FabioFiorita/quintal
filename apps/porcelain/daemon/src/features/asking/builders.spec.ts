import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { nobodyChose, temporaryFolder } from "../../testing.ts";
import { findInstalledBuilders } from "./builders.ts";

afterEach(() => void vi.unstubAllEnvs());

const url = "https://github.example/harbor/pull/12";
const change = { branch: "seat-hold", prUrl: url };

function installed(threads: readonly object[]) {
  const folder = temporaryFolder();
  const file = join(folder, "t3");
  writeFileSync(join(folder, "threads.json"), JSON.stringify(threads));
  writeFileSync(file, `#!/bin/sh\ncat "${folder}/threads.json"\n`);
  chmodSync(file, 0o755);
  vi.stubEnv("PATH", `${folder}:/usr/bin:/bin`);
  vi.stubEnv("CLAUDE_CONFIG_DIR", folder);
  const sessions = join(folder, "projects", folder.replace(/[^a-z0-9]/gi, "-"));
  mkdirSync(sessions, { recursive: true });
  const session = (id: string, lines: readonly object[]) =>
    writeFileSync(
      join(sessions, `${id}.jsonl`),
      lines.map((line) => JSON.stringify(line)).join("\n"),
    );
  return { folder, session };
}

const thread = (threadId: string, updatedAt: string, more: object = {}) => ({
  threadId,
  title: threadId,
  updatedAt,
  parentThreadId: null,
  pullRequests: [{ url }],
  ...more,
});

test("the thread that opened the pull request is found, the latest first", async () => {
  const { folder } = installed([
    thread("earlier", "2026-01-01T12:00:00.000Z"),
    thread("latest", "2026-01-03T12:00:00.000Z"),
    thread("helper", "2026-01-04T12:00:00.000Z", { parentThreadId: "latest" }),
    thread("another", "2026-01-05T12:00:00.000Z", { pullRequests: [] }),
  ]);
  const buildersOf = await findInstalledBuilders([folder], [change], nobodyChose);
  expect(buildersOf(change).map(({ agent }) => agent)).toEqual([
    { kind: "t3", threadId: "latest" },
    { kind: "t3", threadId: "earlier" },
  ]);
});

test("a Claude Code session on the branch is found, unless another tool runs it", async () => {
  const { folder, session } = installed([]);
  session("on-the-branch", [{ entrypoint: "cli" }, { gitBranch: "seat-hold" }]);
  session("elsewhere", [{ entrypoint: "cli" }, { gitBranch: "seat-hold-2" }]);
  session("inside-t3", [{ entrypoint: "t3-code" }, { gitBranch: "seat-hold" }]);
  const buildersOf = await findInstalledBuilders([folder], [change], nobodyChose);
  expect(buildersOf(change).map(({ agent }) => agent)).toEqual([
    { kind: "cli", runsIn: "claude", threadId: "on-the-branch" },
  ]);
});
