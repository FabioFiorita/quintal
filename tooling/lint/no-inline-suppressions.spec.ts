import { expect, test } from "vitest";
import { lintSamples } from "./lint-snippet.ts";

const lint = lintSamples([
  "-c",
  "tooling/lint/no-inline-suppressions.json",
  "--disable-nested-config",
  "--ignore-pattern",
  "apps/*/web/src/routeTree.gen.ts",
]);

const directives = lint.apps({
  "web/src/blanket.ts": "/* oxlint-disable */\nexport const later = setTimeout;",
  "web/src/targeted.ts": "/* oxlint-disable product-rules/no-source-comments */",
  "web/src/next.ts":
    "// oxlint-disable-next-line no-restricted-globals\nexport const request = fetch;",
  "web/src/line.ts": "export const ready = true; // oxlint-disable-line",
  "web/src/jsx.tsx": "export const view = <div>{/* eslint-disable */}</div>;",
});

test("the suppression check catches directives that could silence the guard itself", () => {
  const result = directives();
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error]"));
  expect(diagnostics, result.stdout).toHaveLength(5);
  expect(diagnostics.every((line) => /Unused (?:eslint|oxlint)-disable directive/.test(line))).toBe(
    true,
  );
});
