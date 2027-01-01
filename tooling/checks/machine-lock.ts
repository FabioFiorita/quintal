import { linkSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout } from "node:timers/promises";

const directoryWhateverTmpdirSays = "/tmp/quintal-locks";

export interface LockHolder {
  pid: number;
  owner: string;
  command: string;
}

function processAlive(pid: number) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function readLock(path: string): LockHolder | undefined {
  try {
    const holder = JSON.parse(readFileSync(path, "utf8")) as Partial<LockHolder>;
    if (typeof holder.pid === "number" && typeof holder.owner === "string") {
      return { pid: holder.pid, owner: holder.owner, command: String(holder.command ?? "") };
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
  }
  return { pid: 0, owner: "", command: "an unreadable lock" };
}

function writeAtomically(path: string, holder: LockHolder, publish: (from: string) => void) {
  mkdirSync(dirname(path), { recursive: true });
  const pending = `${path}.${process.pid}.${crypto.randomUUID()}`;
  writeFileSync(pending, JSON.stringify(holder));
  try {
    publish(pending);
  } finally {
    rmSync(pending, { force: true });
  }
}

function reclaimStale(path: string, stale: LockHolder) {
  const moved = `${path}.stale.${crypto.randomUUID()}`;
  try {
    renameSync(path, moved);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  const taken = readLock(moved);
  if (taken && (taken.owner !== stale.owner || taken.pid !== stale.pid)) {
    try {
      linkSync(moved, path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  rmSync(moved, { force: true });
}

export type LockAttempt = { acquired: true } | { acquired: false; holder: LockHolder };

export function tryLock(path: string, holder: LockHolder): LockAttempt {
  for (;;) {
    try {
      writeAtomically(path, holder, (pending) => linkSync(pending, path));
      return { acquired: true };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const current = readLock(path);
    if (!current) continue;
    if (current.owner === holder.owner || !processAlive(current.pid)) {
      reclaimStale(path, current);
      continue;
    }
    return { acquired: false, holder: current };
  }
}

export function moveLock(path: string, owner: string, pid: number) {
  const current = readLock(path);
  if (current?.owner !== owner) return;
  writeAtomically(path, { ...current, pid }, (pending) => renameSync(pending, path));
}

export function releaseLock(path: string, owner: string) {
  if (readLock(path)?.owner === owner) rmSync(path, { force: true });
}

export async function waitForLock(
  path: string,
  holder: LockHolder,
  {
    onWait,
    wait = () => setTimeout(2_000),
  }: { onWait: (holder: LockHolder) => void; wait?: () => Promise<unknown> },
) {
  let announced: LockHolder | undefined;
  for (;;) {
    const attempt = tryLock(path, holder);
    if (attempt.acquired) return;
    if (announced?.pid !== attempt.holder.pid) {
      announced = attempt.holder;
      onWait(attempt.holder);
    }
    await wait();
  }
}

export function machineLock(name: string, directory = directoryWhateverTmpdirSays) {
  return join(directory, `${name}.lock`);
}
