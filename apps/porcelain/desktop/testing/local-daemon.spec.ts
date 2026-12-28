import { homedir } from "node:os";
import { join } from "node:path";
import type { LocalDaemonMode } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { daemonPrograms } from "../src/daemon-program.ts";
import { localDaemon } from "../src/local-daemon.ts";

const address = "http://127.0.0.1:4920";

function computer(mode: LocalDaemonMode = "off", { stranger = false } = {}) {
  const running = new Set<string>();
  const happened: string[] = [];
  const failing = new Map<string, Error>();
  const kept: LocalDaemonMode[] = [];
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
    runners: { open: runner("open"), always: runner("always") },
    keep: (next) => void kept.push(next),
    answers: async () => stranger || running.size > 0,
    address: () => address,
  });
  return { daemon, running, happened, failing, kept };
}

test("runs nothing when it's off, and one daemon at a time in the other modes", async () => {
  const { daemon, happened, kept } = computer();
  await daemon.settled();
  expect(await daemon.read()).toEqual({ mode: "off", state: "stopped", address: null });
  expect(happened).toEqual([]);

  expect(await daemon.run("open")).toEqual({ mode: "open", state: "running", address });
  await daemon.run("always");
  await daemon.run("off");
  expect(happened).toEqual(["start open", "stop open", "start always", "stop always"]);
  expect(kept).toEqual(["open", "always", "off"]);
});

test("quitting stops the app's own daemon and leaves the background one running", async () => {
  const open = computer("open");
  await open.daemon.quit();
  expect(open.happened).toEqual(["start open", "stop open"]);

  const always = computer("always");
  await always.daemon.quit();
  expect(always.happened).toEqual(["start always"]);
});

test("says why a daemon didn't start, and starts it on the next try", async () => {
  const { daemon, failing } = computer();
  failing.set("open", new Error("address already in use"));
  expect(await daemon.run("open")).toEqual({
    mode: "open",
    state: "failed",
    address: null,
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
  expect(await daemon.read()).toEqual({ mode: "always", state: "running", address });
});

test("refuses the first Porcelain's folder", () => {
  const programs = () =>
    daemonPrograms({
      appFolder: "/app",
      version: "1",
      chosenFolder: join(homedir(), ".porcelain"),
      port: "0",
    });
  expect(programs).toThrow("belongs to the first Porcelain");
});
