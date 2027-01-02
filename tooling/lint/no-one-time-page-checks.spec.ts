import { it } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const checks = lint.apps({
  "web/testing/example.spec.ts": `expect(await page.getByRole("button").count()).toBe(0);
expect(await place()).toBe(90);
await expect.poll(() => page.getByRole("button").count()).toBe(0);
expect(page.url()).toBe("/app");`,
});

it("rejects reading the page once in a browser test, and allows polling it", () => {
  expectRuleErrors(checks(), "no-one-time-page-checks", [1, 2]);
});
