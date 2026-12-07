import { expect, it } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const sleeps = lint.root(`import { sleep as pause } from "./helpers.ts";
await pause(100);
await delay(100);
await page.waitForTimeout(100);
await page["waitForMilliseconds"](100);`);

it("rejects sleeps called directly, through an import alias or as a method", () => {
  expectRuleErrors(sleeps(), "no-sleep-helpers", [2, 3, 4, 5]);
});

const events = lint.root(`import { EventEmitter, once } from "node:events";
const source = new EventEmitter();
const delivered = once(source, "ready");
source.emit("ready");
await delivered;`);

it("accepts waiting for an event", () => {
  const result = events();
  expect(result.stdout).toBe("");
});
