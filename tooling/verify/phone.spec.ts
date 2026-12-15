import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { readLock } from "../checks/machine-lock.ts";
import { claimEmulator, emulatorLock, openArguments, releaseEmulator } from "./phone.ts";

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
  serialVariable: "CAPSHUG_ANDROID_SERIAL",
};
const tastik = {
  directory: "/worktrees/b/.verify/tastik-mobile/default",
  command: "Tastik phone verification in /worktrees/b/.verify/tastik-mobile/default",
  serialVariable: "TASTIK_ANDROID_SERIAL",
};

test("Android launchers share one per-user lock per serial across checkouts", () => {
  expect(emulatorLock("emulator-5558")).toBe(
    join(homedir(), ".cache", "android-emulator-locks", "android-emulator-5558.lock"),
  );
});

test("a second run can't take an emulator a live run holds, and learns who holds it", () => {
  const locks = lockDirectory();
  claimEmulator("emulator-5554", capshug, locks);
  expect(() => claimEmulator("emulator-5554", tastik, locks)).toThrow(
    `emulator-5554 is in use by ${capshug.command} (pid ${process.pid}). Wait for it or select a free emulator and set TASTIK_ANDROID_SERIAL.`,
  );
  releaseEmulator("emulator-5554", tastik.directory, locks);
  expect(readLock(emulatorLock("emulator-5554", locks))?.owner).toBe(capshug.directory);
  claimEmulator("emulator-5556", tastik, locks);
});

test("a run takes over an emulator whose previous run exited without stopping", () => {
  const locks = lockDirectory();
  const exited = spawnSync(process.execPath, ["--version"]).pid!;
  writeFileSync(
    emulatorLock("emulator-5554", locks),
    JSON.stringify({ pid: exited, owner: capshug.directory, command: capshug.command }),
  );
  claimEmulator("emulator-5554", tastik, locks);
  expect(readLock(emulatorLock("emulator-5554", locks))).toEqual({
    pid: process.pid,
    owner: tastik.directory,
    command: tastik.command,
  });
  releaseEmulator("emulator-5554", tastik.directory, locks);
  expect(readLock(emulatorLock("emulator-5554", locks))).toBeUndefined();
});

const app = { packageName: "com.example.app", scheme: "example" };

test("open starts the app cold on this run's Metro, with flags every agent-device accepts", () => {
  expect(openArguments(app, 39571)).toEqual([
    "open",
    "com.example.app",
    "example://expo-development-client/?url=http%3A%2F%2Flocalhost%3A39571&disableOnboarding=1",
    "--relaunch",
  ]);
});

test("open <path> hands the link to the app it belongs to", () => {
  expect(openArguments(app, 39571, "/rhythm/months/2026-11")).toEqual([
    "open",
    "com.example.app",
    "example://rhythm/months/2026-11",
  ]);
});
