import { expect, it } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const clockReads = lint.root(`new Date();
Date();
globalThis["Date"].now();
window.performance["now"]();`);

it("rejects current time reads through Date and global clock members", () => {
  expectRuleErrors(clockReads(), "no-wall-clock", [1, 2, 3, 4]);
});

const fakeTimers = lint.root(`import { expect, vi } from "vitest";
vi.useFakeTimers();
vi.setSystemTime(new Date(0));
await vi.advanceTimersByTimeAsync(10);
expect(vi.getMockedSystemTime()).toEqual(new Date(10));
vi.useRealTimers();`);

it("accepts explicit times and Vitest fake timers", () => {
  const result = fakeTimers();
  expect(result.stdout).toBe("");
});

const nonSpec = lint.root(
  `import { test } from "vitest";
test("uses a timeout", () => {}, 500);
await sleep(100);
export const now = () => new Date();`,
  "example.ts",
);

it("leaves non-spec files outside the custom test rules", () => {
  const result = nonSpec();
  expect(result.stdout).toBe("");
});
