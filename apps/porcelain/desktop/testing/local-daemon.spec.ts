import { spawn } from "node:child_process";
import { once } from "node:events";
import { homedir } from "node:os";
import { join } from "node:path";
import type { LocalDaemonMode } from "@porcelain/contracts";
import type { Runner } from "@porcelain/daemon/background";
import { expect, test } from "vitest";
import { companion } from "../src/companion.ts";
import { daemonPrograms } from "../src/daemon-program.ts";
import { localDaemon } from "../src/local-daemon.ts";

const link = { status: "linked", email: "ana@example.com", openAt: "" } as const;

function computer(
  mode: LocalDaemonMode = "off",
  { stranger = false, open }: { stranger?: boolean; open?: Runner } = {},
) {
  const running = new Set<string>();
  const happened: string[] = [];
  const failing = new Map<string, Error>();
  const runner = (name: string) => ({
    async start() {
      const problem = failing.get(name);
      if (problem) throw problem;
      happened.push(`start ${name}`);
      running.add(name);
    },
    async stop() {
      if (running.delete(name)) happened.push(`stop ${name}`);
    },
    isRunning: async () => running.has(name),
  });
  const daemon = localDaemon({
    mode,
    runners: { open: open ?? runner("open"), always: runner("always") },
    keep: () => {},
    account: async () => (stranger || running.size > 0 ? link : null),
    address: () => "http://127.0.0.1:4920",
  });
  return { daemon, running, happened, failing };
}

test("runs nothing when it's off, and one daemon at a time in the other modes", async () => {
  const { daemon, happened } = computer();
  await daemon.settled();
  expect(await daemon.read()).toEqual({ mode: "off", state: "stopped", linkedTo: null });
  expect(happened).toEqual([]);

  expect(await daemon.run("open")).toEqual({
    mode: "open",
    state: "running",
    linkedTo: link.email,
  });
  await daemon.run("always");
  await daemon.run("off");
  expect(happened).toEqual(["start open", "stop open", "start always", "stop always"]);
});

test("quitting stops the app's own daemon and leaves the background one running", async () => {
  const open = computer("open");
  await open.daemon.quit();
  expect(open.happened).toEqual(["start open", "stop open"]);

  const always = computer("always");
  await always.daemon.quit();
  expect(always.happened).toEqual(["start always"]);
});

test("quits at once while its own daemon hangs on the way up", async () => {
  const hung = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
    stdio: ["ignore", "ignore", "ignore", "ipc"],
  });
  const open = companion({ spawn: async () => hung, lastWords: () => "" });
  const { daemon } = computer("open", { open });
  await once(hung, "spawn");
  await daemon.quit();
  expect(hung.signalCode).toBe("SIGTERM");
});

test("says why a daemon didn't start, and starts it on the next try", async () => {
  const { daemon, failing } = computer();
  failing.set("open", new Error("address already in use"));
  expect(await daemon.run("open")).toEqual({
    mode: "open",
    state: "failed",
    linkedTo: null,
    problem: "not_started",
    detail: "address already in use",
  });
  failing.clear();
  expect(await daemon.run("open")).toMatchObject({ state: "running" });
});

test("never starts a second daemon on a folder that one already uses", async () => {
  const { daemon, happened } = computer("off", { stranger: true });
  expect(await daemon.run("open")).toMatchObject({ state: "failed", problem: "already_running" });
  expect(happened).toEqual([]);
});

test("notices a daemon that stopped or came back by itself", async () => {
  const { daemon, running } = computer("always");
  await daemon.settled();
  running.clear();
  expect(await daemon.read()).toMatchObject({ mode: "always", state: "failed" });
  running.add("always");
  expect(await daemon.read()).toEqual({ mode: "always", state: "running", linkedTo: link.email });
});

test("refuses the first Porcelain's folder", () => {
  const programs = () =>
    daemonPrograms({
      server: "http://127.0.0.1:1",
      appFolder: "/app",
      version: "1",
      chosenFolder: join(homedir(), ".porcelain"),
      port: "0",
    });
  expect(programs).toThrow("belongs to the first Porcelain");
});
