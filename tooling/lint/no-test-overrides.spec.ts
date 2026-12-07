import { expect, it } from "vitest";
import { expectRuleErrors, lintSamples } from "./lint-snippet.ts";

const lint = lintSamples();

const overrides = lint.root(
  `import { test as check, describe, vi } from "vitest";
import * as v from "vitest";
check("numeric timeout", () => {}, 500);
const retry = { retry: 2 } as const;
check.each([1])("retry", { ...retry }, () => {});
describe("conditional", { skip: true }, () => {});
check.runIf(false)("conditional", () => {});
vi.setConfig({ testTimeout: 500 });
v.vitest["setConfig"]({ hookTimeout: 500 });
v.test("object timeout", { timeout: 500 }, () => {});`,
  "example.spec.tsx",
);

it("rejects overrides passed to tests and suites or set on Vitest", () => {
  expectRuleErrors(overrides(), "no-test-overrides", [3, 5, 6, 7, 8, 9, 10]);
});

const plainOptions = lint.root(`import { test } from "vitest";
test("ordinary options", { concurrent: false }, () => {});
test.each([1, 2])("case %i", () => {});`);

it("accepts table tests and options that leave timeouts and retries alone", () => {
  const result = plainOptions();
  expect(result.stdout).toBe("");
});
