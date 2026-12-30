import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { readLock } from "../checks/machine-lock.ts";
import { isReady, screenIn, serialIn } from "./phone-screen.ts";
import {
  claimEmulator,
  emulatorLock,
  openArguments,
  phoneOptions,
  releaseEmulator,
} from "./phone.ts";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

function lockDirectory() {
  const directory = mkdtempSync(join(tmpdir(), "emulator-lock-"));
  directories.push(directory);
  return directory;
}

const capshug = {
  directory: "/worktrees/a/.verify/capshug-mobile/default",
  command: "Capshug phone verification in /worktrees/a/.verify/capshug-mobile/default",
};
const tastik = {
  directory: "/worktrees/b/.verify/tastik-mobile/default",
  command: "Tastik phone verification in /worktrees/b/.verify/tastik-mobile/default",
};

test("a second run can't take an emulator a live run holds, and learns who holds it", () => {
  const locks = lockDirectory();
  claimEmulator("emulator-5554", capshug, locks);
  expect(() => claimEmulator("emulator-5554", tastik, locks)).toThrow(
    `emulator-5554 is in use by ${capshug.command} (pid ${process.pid}). Wait for it or open a free device.`,
  );
  releaseEmulator("emulator-5554", tastik.directory, locks);
  expect(readLock(emulatorLock("emulator-5554", locks))?.owner).toBe(capshug.directory);
  claimEmulator("emulator-5556", tastik, locks);
});

const app = { packageName: "com.example.app", scheme: "example" };

test("open starts the app cold on this run's Metro, with flags every agent-device accepts", () => {
  expect(openArguments(app, 39571)).toEqual([
    "open",
    "com.example.app",
    "example://expo-development-client/?url=http%3A%2F%2Flocalhost%3A39571&disableOnboarding=1&disableAutoLaunch=1&disableFab=1",
    "--relaunch",
  ]);
});

test("start takes the phone, a native build and the test server's own options, and leaves the rest", () => {
  const asked = ["start", "--device", "agent-device --session a", "--account", "--run", "review"];
  const { build, ...options } = phoneOptions(asked, ["--account", "--two"]);
  expect(options).toEqual({
    args: ["start", "--run", "review"],
    device: "agent-device --session a",
    server: ["--account"],
  });
  expect(build).toBe(process.arch === "arm64");
  expect(phoneOptions(["start", "--build"]).build).toBe(true);
});

const snapshot = (...nodes: object[]) => JSON.stringify({ data: { nodes } });
const mine = { bundleId: "com.example.app" };

test("a screen is ready once the app shows words and nothing spins", () => {
  const read = (...nodes: object[]) => isReady(screenIn(snapshot(...nodes), "com.example.app"));
  expect(read()).toBe(false);
  expect(read({ ...mine, type: "android.view.View" })).toBe(false);
  expect(read({ bundleId: "com.android.systemui", type: "text", label: "12:30" })).toBe(false);
  const words = { ...mine, type: "android.widget.TextView", label: "Today" };
  expect(read(words, { ...mine, type: "android.widget.ProgressBar" })).toBe(false);
  expect(read(words)).toBe(true);
});

test("start takes the phone its command is bound to, and refuses an iPhone or a guess between two", () => {
  const opened = (data: object) => serialIn(JSON.stringify({ data }));
  const pixel = { platform: "android", serial: "emulator-5586" };
  expect(opened({ ...pixel, selection: { candidateCount: 1 } })).toBe("emulator-5586");
  expect(opened({ ...pixel, selection: { candidateCount: 2 } })).toBeUndefined();
  expect(opened({ platform: "ios", id: "C98C59E6" })).toBeUndefined();
});
