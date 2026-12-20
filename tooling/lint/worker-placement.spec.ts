import { expect, test } from "vitest";
import { placementProblems } from "./worker-placement.ts";

const smart = `{
  // A comment and trailing commas, as in the real configs.
  "name": "demo",
  "placement": { "mode": "smart" },
  "env": { "development": { "vars": {} }, },
}`;

test("a server config with Smart Placement at the top level passes", () => {
  expect(placementProblems("apps/demo/server/wrangler.jsonc", smart)).toEqual([]);
});

test("a server config without Smart Placement fails and says how to fix it", () => {
  const [problem, ...rest] = placementProblems(
    "apps/demo/server/wrangler.jsonc",
    smart.replace(`"placement": { "mode": "smart" },`, ""),
  );
  expect(rest).toEqual([]);
  expect(problem).toContain("apps/demo/server/wrangler.jsonc does not turn on Smart Placement.");
  expect(problem).toContain('Set "placement": { "mode": "smart" } once at the top level');
});

test("an env that overrides the placement fails", () => {
  expect(
    placementProblems(
      "apps/demo/server/wrangler.jsonc",
      smart.replace(`"vars": {}`, `"placement": { "mode": "off" }`),
    ),
  ).toEqual([expect.stringContaining("sets its own placement in env.development.")]);
});
