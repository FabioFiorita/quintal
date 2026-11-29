import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));
const oxlint = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")));

function lint(source: string, filename = "example.spec.ts") {
  const directory = mkdtempSync(join(root, ".test-rules-"));
  try {
    const file = join(directory, filename);
    writeFileSync(file, source);
    return spawnSync(process.execPath, [oxlint, "--format", "unix", file], {
      cwd: root,
      encoding: "utf8",
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

it("rejects test options, sleep helpers and wall-clock reads", () => {
  const result = lint(
    `import { test as check, describe, vi } from "vitest";
import { sleep as pause } from "./helpers.ts";
check("numeric timeout", () => {}, 500);
const options = { retry: 2 } as const; check.each([1])("retry", options, () => {});
describe("conditional", { skip: true }, () => {});
check.runIf(false)("conditional", () => {});
vi.setConfig({ testTimeout: 500 });
await pause(100);
await page.waitForTimeout(100);
new Date();
globalThis["Date"].now();
window.performance["now"]();`,
    "example.spec.tsx",
  );

  expect(result.stderr).toBe("");
  expect(result.status).toBe(1);
  for (const [line, rule] of [
    [3, "no-test-overrides"],
    [4, "no-test-overrides"],
    [5, "no-test-overrides"],
    [6, "no-test-overrides"],
    [7, "no-test-overrides"],
    [8, "no-sleep-helpers"],
    [9, "no-sleep-helpers"],
    [10, "no-wall-clock"],
    [11, "no-wall-clock"],
    [12, "no-wall-clock"],
  ]) {
    expect(result.stdout).toMatch(
      new RegExp(`example\\.spec\\.tsx:${line}:\\d+: .*\\[Error/test-rules\\(${rule}\\)\\]`),
    );
  }
});

it("accepts ordinary test options, event waits and a fake clock", () => {
  const result = lint(`import { expect, test, vi } from "vitest";
import { once, EventEmitter } from "node:events";
test("delivers the event", { concurrent: false }, async () => {
  const source = new EventEmitter();
  const delivered = once(source, "ready");
  source.emit("ready");
  await delivered;
  vi.useFakeTimers();
  vi.setSystemTime(new Date(0));
  await vi.advanceTimersByTimeAsync(10);
  expect(vi.getMockedSystemTime()).toEqual(new Date(10));
  vi.useRealTimers();
});`);

  expect(result.stderr).toBe("");
  expect(result.status, result.stdout).toBe(0);
});

it("leaves non-spec files outside these test rules", () => {
  const result = lint("export const now = () => new Date();", "example.ts");

  expect(result.stderr).toBe("");
  expect(result.status, result.stdout).toBe(0);
});
