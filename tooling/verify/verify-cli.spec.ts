import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";

const exec = promisify(execFile);
const fixture = join(import.meta.dirname, "fake-target.ts");
const stateRoot = join(import.meta.dirname, "../../.verify");
let directory: string;

function cli(...args: string[]) {
  return exec(process.execPath, [fixture, directory, ...args]);
}

beforeEach(async () => {
  await mkdir(stateRoot, { recursive: true });
  directory = await mkdtemp(join(stateRoot, "fake-"));
});

afterEach(async () => {
  await cli("stop");
  await rm(directory, { recursive: true, force: true });
});

test("start makes a target healthy and stop removes its listener and run state", async () => {
  const { stdout } = await cli("start", "--json");
  const started = JSON.parse(stdout);
  expect(started).toMatchObject({ status: "healthy", run: "default" });
  expect(await (await fetch(started.url)).text()).toBe("ok");
  expect(JSON.parse((await cli("status", "--json")).stdout)).toEqual(started);

  await cli("stop");
  await expect(fetch(started.url)).rejects.toThrow();
  await expect(access(join(directory, "default"))).rejects.toMatchObject({ code: "ENOENT" });
  expect(JSON.parse((await cli("status", "--json")).stdout)).toEqual({
    run: "default",
    status: "stopped",
  });
});

test("a second start explains how to stop the existing run or select another", async () => {
  await cli("start");
  await expect(cli("start")).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringMatching(/already exists.+stop --run default.+another --run/),
  });
});

test("an unknown command fails and prints help", async () => {
  await expect(cli("unknown")).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringMatching(/Unknown command "unknown"\.[\s\S]*Usage:[\s\S]*doctor/),
  });
});
