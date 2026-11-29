import { expect, test } from "vitest";
import { affectedPackages, type WorkspacePackage } from "./check-changed.ts";

const workspace: WorkspacePackage[] = [
  { name: "@hello/desktop", directory: "apps/hello/desktop", dependencies: ["@hello/web"] },
  { name: "@hello/web", directory: "apps/hello/web", dependencies: ["@hello/server"] },
  { name: "@hello/server", directory: "apps/hello/server", dependencies: ["@example/data"] },
  { name: "@example/data", directory: "packages/data", dependencies: [] },
  { name: "@hello/site", directory: "apps/hello/site", dependencies: [] },
];

test("includes transitive dependents even when they are listed before their dependencies", () => {
  expect(affectedPackages(["packages/data/src/index.ts"], workspace)).toEqual([
    "@hello/desktop",
    "@hello/web",
    "@hello/server",
    "@example/data",
  ]);
});

test("includes package documentation and deduplicates changed owners", () => {
  expect(
    affectedPackages(["apps/hello/site/README.md", "apps/hello/site/src/index.astro"], workspace),
  ).toEqual(["@hello/site"]);
});

test("an app change includes its dependents without selecting unrelated packages or prerequisites", () => {
  expect(affectedPackages(["apps/hello/web/src/main.tsx"], workspace)).toEqual([
    "@hello/desktop",
    "@hello/web",
  ]);
});

test.each([
  "pnpm-lock.yaml",
  "tooling/checks/shared.ts",
  "apps/hello/AGENTS.md",
  "apps/hello/removed/package.json",
  "packages/data-extra/index.ts",
])("uses the full check for %s outside known package roots", (path) => {
  expect(affectedPackages(["apps/hello/site/README.md", path], workspace)).toBe("full");
});

test("an empty diff selects no packages", () => {
  expect(affectedPackages([], workspace)).toEqual([]);
});
