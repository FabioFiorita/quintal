import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { machineLimits, roomProblem, withBuildSlot } from "./machine.ts";

const stateRoot = join(import.meta.dirname, "../../.verify");
let directory: string;

beforeEach(async () => {
  await mkdir(stateRoot, { recursive: true });
  directory = await mkdtemp(join(stateRoot, "machine-"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

test("a build refuses to start without the memory it needs, and starts when it is there", () => {
  const short = roomProblem(
    "the site build",
    { memoryMiB: 3072 },
    { load: 0.3, availableMiB: 2048 },
  );
  expect(short).toContain(
    "Stopped before the site build: 2.0 GB of memory is free and it needs 3.0 GB.",
  );
  expect(
    roomProblem("the site build", { memoryMiB: 3072 }, { load: 0.3, availableMiB: 22_000 }),
  ).toBeUndefined();
});

test("a long build refuses to start on a busy machine, and a short one only needs memory", () => {
  const busy = { load: 41.56, availableMiB: 22_000 };
  expect(roomProblem("the Android build", { memoryMiB: 6144, maxLoad: 10 }, busy)).toContain(
    "the one-minute load is 41.56 and the limit for this build is 10",
  );
  expect(roomProblem("the site build", { memoryMiB: 3072 }, busy)).toBeUndefined();
});

test("builds take turns in the machine's build slot", async () => {
  const slot = join(directory, "slot");
  const limits = { ...machineLimits, slotCheckMs: 20, slotReportMs: 0 };
  const order: string[] = [];
  const { promise: gate, resolve: release } = Promise.withResolvers<void>();
  const { promise: firstStarted, resolve: started } = Promise.withResolvers<void>();
  const { promise: secondWaits, resolve: waits } = Promise.withResolvers<void>();
  vi.spyOn(console, "error").mockImplementation((message: string) => {
    if (message.startsWith("Waiting for first (process")) waits();
  });
  const first = withBuildSlot(
    slot,
    "first",
    async () => {
      order.push("first starts");
      started();
      await gate;
      order.push("first ends");
    },
    limits,
  );
  await firstStarted;
  const second = withBuildSlot(slot, "second", async () => order.push("second starts"), limits);
  await secondWaits;
  release();
  await Promise.all([first, second]);
  expect(order).toEqual(["first starts", "first ends", "second starts"]);
});

test("a build slot whose owner died is taken over, and a live owner's slot is not", async () => {
  const slot = join(directory, "slot");
  const dead = spawn(process.execPath, ["-e", ""]);
  await new Promise((resolve) => dead.on("exit", resolve));
  await mkdir(slot);
  await writeFile(
    join(slot, "owner.json"),
    JSON.stringify({ pid: dead.pid, operation: "a killed build", since: "" }),
  );
  await expect(withBuildSlot(slot, "the site build", async () => "built")).resolves.toBe("built");

  await mkdir(slot);
  await writeFile(
    join(slot, "owner.json"),
    JSON.stringify({ pid: process.pid, operation: "a live build", since: "now" }),
  );
  await expect(
    withBuildSlot(slot, "the site build", async () => "built", {
      ...machineLimits,
      slotWaitMs: 100,
      slotCheckMs: 20,
    }),
  ).rejects.toThrow("a live build (process");
});
