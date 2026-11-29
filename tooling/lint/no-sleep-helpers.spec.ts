import { expect, it } from "vitest";
import { expectRuleErrors, lintSnippet } from "./lint-snippet.ts";

it("rejects sleeps called directly, through an import alias or as a method", () => {
  const result = lintSnippet(`import { sleep as pause } from "./helpers.ts";
await pause(100);
await delay(100);
await page.waitForTimeout(100);
await page["waitForMilliseconds"](100);`);

  expectRuleErrors(result, "no-sleep-helpers", [2, 3, 4, 5]);
});

it("accepts waiting for an event", () => {
  const result = lintSnippet(`import { EventEmitter, once } from "node:events";
const source = new EventEmitter();
const delivered = once(source, "ready");
source.emit("ready");
await delivered;`);

  expect(result.status, result.stdout).toBe(0);
});
