import { execFile, spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import { machineLock, releaseLock, waitForLock } from "../checks/machine-lock.ts";

export const machineLimits = {
  slotWaitMs: 15 * 60_000,
  slotCheckMs: 2_000,
};

export interface Room {
  load: number;
  availableMiB: number;
}

const exec = promisify(execFile);

async function readRoom(): Promise<Room | undefined> {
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

export interface Need {
  memoryMiB: number;
  maxLoad?: number;
}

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

export async function withBuildSlot<T>(
  slot: string,
  operation: string,
  work: () => Promise<T>,
  limits = machineLimits,
): Promise<T> {
  const deadline = Date.now() + limits.slotWaitMs;
  const owner = crypto.randomUUID();
  let holder = "";
  await waitForLock(
    slot,
    { pid: process.pid, owner, command: operation },
    {
      onWait: ({ command, pid }) => {
        holder = `${command} (process ${pid})`;
        console.error(`Waiting for ${holder} to finish before ${operation}.`);
      },
      wait: async () => {
        if (Date.now() >= deadline)
          throw new Error(
            `Stopped before ${operation}: waited ${limits.slotWaitMs / 60_000} minutes for ${holder} to free the machine's build slot. Builds take turns so two agents can't fill the memory at once. Check that build, then rerun.`,
          );
        await setTimeout(limits.slotCheckMs);
      },
    },
  );
  try {
    return await work();
  } finally {
    releaseLock(slot, owner);
  }
}

export function heavyStep<T>(operation: string, need: Need, work: () => Promise<T>) {
  return withBuildSlot(machineLock("verify-build"), operation, async () => {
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

function memoryScopes() {
  scopes ??=
    process.platform === "linux" &&
    spawnSync("systemd-run", ["--user", "--scope", "--quiet", "--collect", "true"]).status === 0;
  return scopes;
}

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
