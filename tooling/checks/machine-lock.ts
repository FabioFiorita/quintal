import { linkSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout } from "node:timers/promises";

/**
 * Locks every worktree on this machine shares. They live in /tmp rather than os.tmpdir(), because
 * some runs point TMPDIR into their own checkout and would stop seeing each other's locks.
 */
export const machineLockDirectory = "/tmp/quintal-locks";

export interface LockHolder {
  /** The process whose life the lock lasts for. A lock whose process exited is free. */
  pid: number;
  /** Who took the lock; only this owner can move or release it. */
  owner: string;
  /** What the holder is doing, shown to whoever has to wait. */
  command: string;
}

export function processAlive(pid: number) {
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

/** Takes the lock unless a live process holds it. A lock left by an exited process is taken over. */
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

/** Moves the lock to another process of the same owner, like the server a short-lived command starts. */
export function moveLock(path: string, owner: string, pid: number) {
  const current = readLock(path);
  if (current?.owner !== owner) return;
  writeAtomically(path, { ...current, pid }, (pending) => renameSync(pending, path));
}

/** Releases the lock only when this owner holds it, so a refused run never frees someone else's. */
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

export function machineLock(name: string, directory = machineLockDirectory) {
  return join(directory, `${name}.lock`);
}
