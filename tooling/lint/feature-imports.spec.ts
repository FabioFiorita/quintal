import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { featureImportProblem, featureImports, pairsInCircles } from "./feature-imports.ts";

const root = resolve(import.meta.dirname, "../..");
const feature = (path: string) => `apps/capshug/server/src/features/${path}`;
const problem = (from: string, to: string) => featureImportProblem(feature(from), feature(to));

test("a feature uses only the features it is listed with, through their domain.ts", () => {
  expect(problem("reports/domain.ts", "medicines/doses/domain.ts")).toBeUndefined();
  expect(problem("reports/domain.ts", "medicines/doses/plan.pure.ts")).toContain("domain.ts");
  expect(problem("medicines/routes/take-doses.ts", "achievements/domain.ts")).toContain(
    "src/actions",
  );
  expect(problem("medicines/doses/domain.ts", "medicines/domain.ts")).toBeUndefined();
});

test("without a domain.ts, features use any file of the features they are listed with", () => {
  const daemon = (path: string) => `apps/porcelain/daemon/src/features/${path}`;
  const heads = daemon("heads/head.ts");
  const comments = daemon("comments/comments.ts");
  expect(featureImportProblem(comments, heads)).toBeUndefined();
  expect(featureImportProblem(heads, comments)).toContain("src/actions");
});

test("a client's features go one way too, and share their keys beside them", () => {
  const client = (path: string) => `apps/capshug/client/src/features/${path}`;
  const removal = client("medicines/delete-medicine.ts");
  const days = client("doses/resolved.ts");
  expect(featureImportProblem(removal, days)).toBeUndefined();
  expect(featureImportProblem(days, removal)).toContain("src/keys.ts");
});

test("a store reads any feature's tables, and the stores of the features it is listed with", () => {
  expect(problem("medicines/doses/store.ts", "imports/tables.ts")).toBeUndefined();
  expect(problem("imports/store.ts", "medicines/store.ts")).toBeUndefined();
  expect(problem("medicines/store.ts", "imports/store.ts")).toContain("src/actions");
  expect(problem("medicines/domain.ts", "imports/tables.ts")).toContain("src/actions");
});

test("no pair leads back to its start, and every feature listed exists", () => {
  expect(pairsInCircles({ lists: ["sharing"], sharing: ["live"], live: ["lists"] })).toEqual([
    "lists",
    "sharing",
    "live",
  ]);
  for (const [app, table] of Object.entries(featureImports)) {
    expect(pairsInCircles(table)).toEqual([]);
    for (const name of new Set([...Object.keys(table), ...Object.values(table).flat()])) {
      expect(existsSync(resolve(root, app, "src/features", name)), `${app} ${name}`).toBe(true);
    }
  }
});
