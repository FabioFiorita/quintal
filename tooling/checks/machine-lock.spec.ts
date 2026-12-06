import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import {
  machineLock,
  moveLock,
  readLock,
  releaseLock,
  tryLock,
  waitForLock,
  type LockHolder,
} from "./machine-lock.ts";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

function lockPath() {
  const directory = mkdtempSync(join(tmpdir(), "machine-lock-"));
  directories.push(directory);
  return machineLock("example", directory);
}

function exitedPid() {
  const { pid } = spawnSync(process.execPath, ["--version"]);
  return pid!;
}

const live: LockHolder = { pid: process.pid, owner: "first", command: "pnpm check:changed" };
const second: LockHolder = { pid: process.pid, owner: "second", command: "verify start" };

test("a live holder keeps the lock and the next caller learns who holds it", () => {
  const path = lockPath();
  expect(tryLock(path, live)).toEqual({ acquired: true });
  expect(tryLock(path, second)).toEqual({ acquired: false, holder: live });
  expect(readLock(path)).toEqual(live);
});

test("a lock left by a process that exited is taken over", () => {
  const path = lockPath();
  expect(tryLock(path, { ...live, pid: exitedPid() })).toEqual({ acquired: true });
  expect(tryLock(path, second)).toEqual({ acquired: true });
  expect(readLock(path)).toEqual(second);
  expect(readdirSync(join(path, ".."))).toEqual(["example.lock"]);
});

test("an unreadable lock is taken over", () => {
  const path = lockPath();
  writeFileSync(path, "not json");
  expect(tryLock(path, second)).toEqual({ acquired: true });
});

test("only the owner can move or release the lock", () => {
  const path = lockPath();
  tryLock(path, live);
  releaseLock(path, "second");
  moveLock(path, "second", 1);
  expect(readLock(path)).toEqual(live);

  const server = exitedPid();
  moveLock(path, "first", server);
  expect(readLock(path)).toEqual({ ...live, pid: server });
  releaseLock(path, "first");
  expect(readLock(path)).toBeUndefined();
});

test("waiting announces the holder once and takes the lock when it is released", async () => {
  const path = lockPath();
  tryLock(path, live);
  const announced: LockHolder[] = [];
  let waits = 0;
  await waitForLock(path, second, {
    onWait: (holder) => announced.push(holder),
    wait: async () => {
      waits += 1;
      if (waits === 2) releaseLock(path, "first");
    },
  });
  expect(announced).toEqual([live]);
  expect(waits).toBe(2);
  expect(readLock(path)).toEqual(second);
});
