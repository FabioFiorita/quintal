import { it } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const clockReads = lint.root(`new Date();
Date();
globalThis["Date"].now();
window.performance["now"]();`);

it("rejects current time reads through Date and global clock members", () => {
  expectRuleErrors(clockReads(), "no-wall-clock", [1, 2, 3, 4]);
});
