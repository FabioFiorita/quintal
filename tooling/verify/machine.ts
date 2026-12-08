import { execFile, spawnSync } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";

/**
 * What a verify build needs from the machine. On 8 Dec 2026 two agents built at once next to a
 * 13 GB emulator, and one runaway site build filled 26 GB of memory and 29 GB of swap until the
 * kernel killed whole agent sessions. Builds now take turns, start only when memory is free,
 * and the ones known to run away get a hard memory cap.
 */
export const machineLimits = {
  slotWaitMs: 15 * 60_000,
  slotCheckMs: 2_000,
  slotReportMs: 30_000,
};

export interface Room {
  load: number;
  availableMiB: number;
}

const exec = promisify(execFile);

/** Reads the one-minute load and the memory the kernel can hand out without swapping. */
export async function readRoom(): Promise<Room | undefined> {
  if (process.platform !== "linux") return undefined;
  const [loadavg, meminfo] = await Promise.all([
    readFile("/proc/loadavg", "utf8"),
    readFile("/proc/meminfo", "utf8"),
  ]);
  const load = Number(loadavg.split(" ")[0]);
  const available = /^MemAvailable:\s+(\d+) kB$/m.exec(meminfo)?.[1];
  if (!Number.isFinite(load) || available === undefined)
    throw new Error("Cannot read the load from /proc/loadavg or MemAvailable from /proc/meminfo.");
  return { load, availableMiB: Math.floor(Number(available) / 1024) };
}

const gib = (mib: number) => `${(mib / 1024).toFixed(1)} GB`;

/** What one build needs free: memory always, and for long builds a one-minute load at or under `maxLoad`. */
export interface Need {
  memoryMiB: number;
  maxLoad?: number;
}

/** Says why `operation` must not start on a machine in this state, or nothing when it may. */
export function roomProblem(operation: string, need: Need, room: Room) {
  const needMiB = need.memoryMiB;
  if (room.availableMiB < needMiB) {
    return `Stopped before ${operation}: ${gib(room.availableMiB)} of memory is free and it needs ${gib(needMiB)}. A build started without room pushes the machine into swap, and on 8 Dec that took every agent session down. Stop runs you no longer need (status, stop --run) or close the emulator, then rerun.`;
  }
  if (need.maxLoad !== undefined && room.load > need.maxLoad) {
    return `Stopped before ${operation}: the one-minute load is ${room.load} and the limit for this build is ${need.maxLoad}. Wait for the other work to finish, then rerun.`;
  }
  return undefined;
}

interface SlotOwner {
  pid: number;
  operation: string;
  since: string;
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function readOwner(slot: string): Promise<SlotOwner | undefined> {
  try {
    return JSON.parse(await readFile(join(slot, "owner.json"), "utf8")) as SlotOwner;
  } catch {
    return undefined;
  }
}

async function abandoned(slot: string, owner: SlotOwner | undefined) {
  if (owner) return !alive(owner.pid);
  const created = await stat(slot).then(
    (info) => info.mtimeMs,
    () => Date.now(),
  );
  return Date.now() - created > 30_000;
}

/** Runs `work` while holding the machine's one build slot, so builds from every worktree and agent take turns. */
export async function withBuildSlot<T>(
  slot: string,
  operation: string,
  work: () => Promise<T>,
  limits = machineLimits,
): Promise<T> {
  const deadline = Date.now() + limits.slotWaitMs;
  let reported = 0;
  for (;;) {
    try {
      await mkdir(slot);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const owner = await readOwner(slot);
    if (await abandoned(slot, owner)) {
      await rm(slot, { recursive: true, force: true });
      continue;
    }
    const holder = owner
      ? `${owner.operation} (process ${owner.pid}, since ${owner.since})`
      : "another build";
    if (Date.now() >= deadline) {
      throw new Error(
        `Stopped before ${operation}: waited ${limits.slotWaitMs / 60_000} minutes for ${holder} to free the machine's build slot. Builds take turns so two agents can't fill the memory at once. Check that build, then rerun.`,
      );
    }
    if (Date.now() - reported >= limits.slotReportMs) {
      console.error(`Waiting for ${holder} to finish before ${operation}.`);
      reported = Date.now();
    }
    await setTimeout(limits.slotCheckMs);
  }
  try {
    const owner: SlotOwner = { pid: process.pid, operation, since: new Date().toISOString() };
    await writeFile(join(slot, "owner.json"), JSON.stringify(owner));
    return await work();
  } finally {
    await rm(slot, { recursive: true, force: true });
  }
}

const buildSlot = join(process.env.XDG_RUNTIME_DIR ?? tmpdir(), "quintal-verify-build-slot");

/** Runs a heavy verify build: it waits for the machine's build slot, then starts only when the machine has what it needs. */
export function heavyStep<T>(operation: string, need: Need, work: () => Promise<T>) {
  return withBuildSlot(buildSlot, operation, async () => {
    const room = await readRoom();
    if (room) {
      const problem = roomProblem(operation, need, room);
      if (problem) throw new Error(problem);
      console.error(
        `Starting ${operation} with ${gib(room.availableMiB)} free and a one-minute load of ${room.load}.`,
      );
    }
    return work();
  });
}

let scopes: boolean | undefined;

/** Whether this machine can put a command in its own memory-capped scope (Linux with a user systemd). */
export function memoryScopes() {
  scopes ??=
    process.platform === "linux" &&
    spawnSync("systemd-run", ["--user", "--scope", "--quiet", "--collect", "true"]).status === 0;
  return scopes;
}

/**
 * Runs a command that has run away before inside its own memory cap, so when it runs away again
 * the kernel stops it at `capMiB` instead of filling the machine's memory and swap.
 */
export async function runCapped(
  operation: string,
  file: string,
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv; capMiB: number },
) {
  const { cwd, env, capMiB } = options;
  console.error(
    memoryScopes()
      ? `Capping ${operation} at ${gib(capMiB)} of memory.`
      : `Running ${operation} without a memory cap: this machine has no user systemd to cap it with.`,
  );
  const [command, commandArgs] = memoryScopes()
    ? [
        "systemd-run",
        [
          "--user",
          "--scope",
          "--quiet",
          "--collect",
          "-p",
          `MemoryMax=${capMiB}M`,
          "-p",
          "MemorySwapMax=0",
          "--",
          file,
          ...args,
        ],
      ]
    : [file, args];
  try {
    return await exec(command, commandArgs, { cwd, env, maxBuffer: 20_000_000 });
  } catch (error) {
    const { signal } = error as { signal?: NodeJS.Signals | null };
    if (memoryScopes() && (signal === "SIGKILL" || signal === "SIGTERM")) {
      throw new Error(
        `${operation} passed its ${gib(capMiB)} memory cap and was stopped. Normally it needs far less, so something in it is running away: look for a change that makes it read or bundle far more than before.`,
        { cause: error },
      );
    }
    throw error;
  }
}
