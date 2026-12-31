import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import type { AgentTarget } from "@porcelain/contracts";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { nobodyChose, temporaryFolder } from "../../testing.ts";
import { deliverToAgent } from "./deliver.ts";

const claude: AgentTarget = { kind: "cli", runsIn: "claude", threadId: "session-1" };
const codex: AgentTarget = { kind: "codex", threadId: "thread-1" };

let folder = "";
let calls = () => "";

function command(name: string, script: string) {
  const file = join(folder, name);
  writeFileSync(file, `#!/bin/sh\necho "${name} $*" >> "${folder}/calls"\n${script}\n`);
  chmodSync(file, 0o755);
}

beforeEach(() => {
  folder = temporaryFolder();
  calls = () => readFileSync(join(folder, "calls"), "utf8");
  vi.stubEnv("PATH", `${folder}:/usr/bin:/bin`);
  vi.stubEnv("CLAUDE_CONFIG_DIR", folder);
  vi.spyOn(console, "error").mockImplementation(() => {});
  return () => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  };
});

function openClaude(afterwards: string) {
  const socket = join(folder, "inbox.sock");
  const got = Promise.withResolvers<string>();
  const session = (status: string) =>
    writeFileSync(
      join(folder, "sessions/7.json"),
      JSON.stringify({ messagingSocketPath: socket, status }),
    );
  const inbox = createServer({ allowHalfOpen: true }, (connection) => {
    void text(connection).then((line) => {
      session(afterwards);
      connection.end();
      got.resolve(line);
    });
  }).listen(socket);
  onTestFinished(() => void inbox.close());
  mkdirSync(join(folder, "sessions"));
  session("idle");
  command("claude", `echo '[{"pid":7,"sessionId":"session-1"}]'`);
  return got.promise;
}

test("an open Claude Code session gets the message in its inbox", async () => {
  const got = openClaude("busy");
  expect(await deliverToAgent(claude, "Hi\nthere", folder, nobodyChose)).toEqual({
    status: "delivered",
  });
  expect(JSON.parse(await got)).toMatchObject({ message: { content: "Hi\nthere" } });
});

test("a Claude Code session that asks the person first says so", async () => {
  void openClaude("waiting");
  expect(await deliverToAgent(claude, "Hi", folder, nobodyChose)).toEqual({
    status: "failed",
    problem: "needs_approval",
  });
});

test("a closed Claude Code session goes on in the background", async () => {
  command("claude", "echo '[]'");
  expect(await deliverToAgent(claude, "Hi", folder, nobodyChose)).toEqual({ status: "delivered" });
  expect(calls()).toContain("claude --bg --resume session-1 Hi");
});

test("Codex is only said to have a message when its thread woke up", async () => {
  command("codex", "");
  expect(await deliverToAgent(codex, "Hi", folder, nobodyChose)).toEqual({ status: "delivered" });
  expect(calls()).toContain("codex app-server daemon start\ncodex queue --thread thread-1");
  command("codex", 'echo "could not resume thread" >&2');
  expect(await deliverToAgent(codex, "Hi", folder, nobodyChose)).toEqual({ status: "queued" });
  command("codex", "exit 1");
  expect(await deliverToAgent(codex, "Hi", folder, nobodyChose)).toEqual({ status: "failed" });
});
