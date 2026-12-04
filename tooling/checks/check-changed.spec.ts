import { expect, test } from "vitest";
import {
  affectedPackages,
  planShards,
  readWorkspace,
  shardOf,
  shards,
  type WorkspacePackage,
} from "./check-changed.ts";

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

const products: WorkspacePackage[] = [
  { name: "quintal", directory: "", dependencies: [] },
  { name: "@quintal/tooling", directory: "tooling", dependencies: [] },
  { name: "@quintal/ui", directory: "packages/ui", dependencies: [] },
  { name: "@tastik/web", directory: "apps/tastik/web", dependencies: ["@quintal/ui"] },
  { name: "@tastik/desktop", directory: "apps/tastik/desktop", dependencies: ["@tastik/web"] },
  { name: "@tastik/server", directory: "apps/tastik/server", dependencies: [] },
  { name: "@capshug/server", directory: "apps/capshug/server", dependencies: [] },
];

test("the full check plans every shard with every package except the root", () => {
  expect(planShards("full", products)).toEqual([
    { shard: "repo", packages: [] },
    { shard: "shared", packages: ["@quintal/tooling", "@quintal/ui"] },
    { shard: "tastik-web", packages: ["@tastik/web"] },
    { shard: "tastik", packages: ["@tastik/desktop", "@tastik/server"] },
    { shard: "capshug", packages: ["@capshug/server"] },
  ]);
});

test("a change plans only the shards that own affected packages, plus repository lint", () => {
  expect(
    planShards(affectedPackages(["apps/tastik/web/src/main.tsx"], products), products),
  ).toEqual([
    { shard: "repo", packages: [] },
    { shard: "tastik-web", packages: ["@tastik/web"] },
    { shard: "tastik", packages: ["@tastik/desktop"] },
  ]);
});

test("an empty diff still plans repository lint and format", () => {
  expect(planShards([], products)).toEqual([{ shard: "repo", packages: [] }]);
});

test("a package outside every shard stops the plan instead of going unchecked", () => {
  const unowned = [
    ...products,
    { name: "@other/web", directory: "apps/other/web", dependencies: [] },
  ];
  expect(() => planShards("full", unowned)).toThrow(
    /@other\/web \(apps\/other\/web\) has no CI shard/,
  );
});

test("every workspace package belongs to a shard that has packages to check", () => {
  const workspace = readWorkspace().filter(({ directory }) => directory !== "");
  const owners = new Set(workspace.map(shardOf));
  expect(shards.filter((shard) => shard !== "repo" && !owners.has(shard))).toEqual([]);
});
