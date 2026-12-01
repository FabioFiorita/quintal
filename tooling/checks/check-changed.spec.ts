import { expect, test } from "vitest";
import { affectedPackages, type WorkspacePackage } from "./check-changed.ts";

const workspace: WorkspacePackage[] = [
  { name: "@example/desktop", directory: "apps/example/desktop", dependencies: ["@example/web"] },
  { name: "@example/web", directory: "apps/example/web", dependencies: ["@example/server"] },
  { name: "@example/server", directory: "apps/example/server", dependencies: ["@example/data"] },
  { name: "@example/data", directory: "packages/data", dependencies: [] },
  { name: "@example/site", directory: "apps/example/site", dependencies: [] },
];

test("includes transitive dependents even when they are listed before their dependencies", () => {
  expect(affectedPackages(["packages/data/src/index.ts"], workspace)).toEqual([
    "@example/desktop",
    "@example/web",
    "@example/server",
    "@example/data",
  ]);
});

test("includes package documentation and deduplicates changed owners", () => {
  expect(
    affectedPackages(
      ["apps/example/site/README.md", "apps/example/site/src/index.astro"],
      workspace,
    ),
  ).toEqual(["@example/site"]);
});

test("an app change includes its dependents without selecting unrelated packages or prerequisites", () => {
  expect(affectedPackages(["apps/example/web/src/main.tsx"], workspace)).toEqual([
    "@example/desktop",
    "@example/web",
  ]);
});

test.each([
  "pnpm-lock.yaml",
  "tooling/checks/shared.ts",
  "apps/example/AGENTS.md",
  "apps/example/removed/package.json",
  "packages/data-extra/index.ts",
])("uses the full check for %s outside known package roots", (path) => {
  expect(affectedPackages(["apps/example/site/README.md", path], workspace)).toBe("full");
});

test("an empty diff selects no packages", () => {
  expect(affectedPackages([], workspace)).toEqual([]);
});
