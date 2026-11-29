import { expect, it } from "vitest";
import { expectRuleErrors, lintSnippet } from "./lint-snippet.ts";

it("rejects current time reads through Date and global clock members", () => {
  const result = lintSnippet(`new Date();
Date();
globalThis["Date"].now();
window.performance["now"]();`);

  expectRuleErrors(result, "no-wall-clock", [1, 2, 3, 4]);
});

it("accepts explicit times and Vitest fake timers", () => {
  const result = lintSnippet(`import { expect, vi } from "vitest";
vi.useFakeTimers();
vi.setSystemTime(new Date(0));
await vi.advanceTimersByTimeAsync(10);
expect(vi.getMockedSystemTime()).toEqual(new Date(10));
vi.useRealTimers();`);

  expect(result.status, result.stdout).toBe(0);
});

it("leaves non-spec files outside the custom test rules", () => {
  const result = lintSnippet(
    `import { test } from "vitest";
test("uses a timeout", () => {}, 500);
await sleep(100);
export const now = () => new Date();`,
    "example.ts",
  );

  expect(result.status, result.stdout).toBe(0);
});
