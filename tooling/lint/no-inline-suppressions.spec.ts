import { expect, test } from "vitest";
import { lintAppSnippets } from "./lint-snippet.ts";

const config = [
  "-c",
  "tooling/lint/no-inline-suppressions.json",
  "--disable-nested-config",
  "--ignore-pattern",
  "apps/*/web/src/routeTree.gen.ts",
];

test("the suppression check catches directives that could silence the guard itself", () => {
  const result = lintAppSnippets(
    {
      "web/src/blanket.ts": "/* oxlint-disable */\nexport const later = setTimeout;",
      "web/src/targeted.ts": "/* oxlint-disable product-rules/no-source-comments */",
      "web/src/next.ts":
        "// oxlint-disable-next-line no-restricted-globals\nexport const request = fetch;",
      "web/src/line.ts": "export const ready = true; // oxlint-disable-line",
      "web/src/jsx.tsx": "export const view = <div>{/* eslint-disable */}</div>;",
    },
    config,
  );
  expect(result.status, result.stdout).toBe(1);
  const diagnostics = result.stdout.split("\n").filter((line) => line.includes("[Error]"));
  expect(diagnostics, result.stdout).toHaveLength(5);
  expect(diagnostics.every((line) => /Unused (?:eslint|oxlint)-disable directive/.test(line))).toBe(
    true,
  );
});

test("the suppression check allows generated code, directive-shaped literals and ordinary lint errors", () => {
  const result = lintAppSnippets(
    {
      "web/src/routeTree.gen.ts": '/* eslint-disable */\nexport const route = "home";',
      "web/src/ordinary.tsx": [
        'const unused = "/* oxlint-disable */";',
        "export const template = `example ${true} // eslint-disable`;",
        "export const view = <div>/* oxlint-disable */</div>;",
      ].join("\n"),
    },
    config,
  );
  expect(result.status, result.stdout).toBe(0);
});
