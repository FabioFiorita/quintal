import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import {
  affectedPackages,
  planShards,
  readWorkspace,
  shardsOf,
  shards,
  type WorkspacePackage,
} from "./check-changed.ts";
import { readReferences } from "./check-changed-references.ts";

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

test.each([
  "pnpm-lock.yaml",
  "package.json",
  "tooling/checks/check-changed.ts",
  "tooling/checks/check-changed-references.ts",
  ".github/workflows/check.yml",
  ".github/actions/setup/action.yml",
  "packages/data-extra/index.ts",
])("uses the full check for %s, which decides what runs or belongs to no package", (path) => {
  expect(affectedPackages(["apps/example/site/README.md", path], workspace)).toBe("full");
});

test("markdown in a marketing site is site content, so it checks the site", () => {
  expect(affectedPackages(["apps/example/site/src/content/launch.md"], workspace)).toEqual([
    "@example/site",
  ]);
});

const products: WorkspacePackage[] = [
  { name: "quintal", directory: "", dependencies: [] },
  { name: "@quintal/tooling", directory: "tooling", dependencies: [] },
  { name: "@quintal/ui", directory: "packages/ui", dependencies: [] },
  { name: "@tastik/contracts", directory: "apps/tastik/contracts", dependencies: [] },
  {
    name: "@tastik/web",
    directory: "apps/tastik/web",
    dependencies: ["@quintal/ui", "@tastik/contracts"],
  },
  { name: "@tastik/desktop", directory: "apps/tastik/desktop", dependencies: ["@tastik/web"] },
  { name: "@tastik/mobile", directory: "apps/tastik/mobile", dependencies: [] },
  { name: "@tastik/server", directory: "apps/tastik/server", dependencies: [] },
  { name: "@capshug/server", directory: "apps/capshug/server", dependencies: [] },
  { name: "@capshug/mobile", directory: "apps/capshug/mobile", dependencies: [] },
  { name: "@porcelain/daemon", directory: "apps/porcelain/daemon", dependencies: [] },
];

function plannedShards(paths: readonly string[] | "full") {
  const selected = paths === "full" ? paths : affectedPackages(paths, products);
  return planShards(selected, products).map(({ shard }) => shard);
}

test("the full check plans every shard with every package except the root", () => {
  expect(planShards("full", products)).toEqual([
    { shard: "repo", packages: [] },
    { shard: "shared", packages: ["@quintal/tooling", "@quintal/ui"] },
    { shard: "tastik-web-chromium-1", packages: ["@tastik/web"] },
    { shard: "tastik-web-chromium-2", packages: ["@tastik/web"] },
    { shard: "tastik-web-webkit-1", packages: ["@tastik/web"] },
    { shard: "tastik-web-webkit-2", packages: ["@tastik/web"] },
    {
      shard: "tastik",
      packages: ["@tastik/contracts", "@tastik/desktop", "@tastik/server"],
    },
    { shard: "tastik-mobile", packages: ["@tastik/mobile"] },
    { shard: "capshug", packages: ["@capshug/server"] },
    { shard: "capshug-mobile", packages: ["@capshug/mobile"] },
    { shard: "porcelain", packages: ["@porcelain/daemon"] },
  ]);
});

test("a change plans only the shards that own affected packages, plus repository lint", () => {
  expect(
    planShards(affectedPackages(["apps/tastik/web/src/main.tsx"], products), products),
  ).toEqual([
    { shard: "repo", packages: [] },
    { shard: "tastik-web-chromium-1", packages: ["@tastik/web"] },
    { shard: "tastik-web-chromium-2", packages: ["@tastik/web"] },
    { shard: "tastik-web-webkit-1", packages: ["@tastik/web"] },
    { shard: "tastik-web-webkit-2", packages: ["@tastik/web"] },
    { shard: "tastik", packages: ["@tastik/desktop"] },
  ]);
});

test.each([
  "tooling/checks/open-questions.ts",
  ".agents/skills/verify-web/cli.ts",
  ".github/workflows/release.yml",
  ".oxlintrc.json",
])("a change to %s, which no app uses, runs the tooling tests and repository lint", (path) => {
  expect(plannedShards([path])).toEqual(["repo", "shared"]);
  expect(affectedPackages([path], products)).toEqual(["@quintal/tooling"]);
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

const realWorkspace = readWorkspace();
const workspacePackages = realWorkspace.filter(({ directory }) => directory !== "");
const references = readReferences(
  resolve(import.meta.dirname, "../.."),
  realWorkspace.map(({ directory }) => directory),
);

test("changing a check that packages use checks the packages whose typecheck or tests use it", () => {
  const selected = affectedPackages(
    ["tooling/checks/ios-entitlements.ts"],
    realWorkspace,
    references,
  );
  expect(selected).toHaveLength(["@capshug/mobile", "@quintal/tooling", "@tastik/mobile"].length);
  expect(selected).toEqual(
    expect.arrayContaining(["@capshug/mobile", "@quintal/tooling", "@tastik/mobile"]),
  );
});

test.each([
  ["tooling/migrations/check.ts", "@capshug/server"],
  ["tooling/lint/web-styles.ts", "@tastik/web"],
])("changing %s reaches %s through a test script or another tooling file", (path, name) => {
  expect(affectedPackages([path], realWorkspace, references)).toContain(name);
});

test.each(["tooling/vitest.shared.ts", "tooling/tsconfig.base.json"])(
  "changing %s plans every shard",
  (path) => {
    const selected = affectedPackages([path], realWorkspace, references);
    expect(planShards(selected, realWorkspace).map(({ shard }) => shard)).toEqual([...shards]);
  },
);

test.each(workspacePackages.map((pkg) => [pkg.name, pkg] as const))(
  "CI runs %s's typecheck once and everything its test script runs",
  (_name, pkg) => {
    const manifest = JSON.parse(
      readFileSync(
        join(resolve(import.meta.dirname, "../.."), pkg.directory, "package.json"),
        "utf8",
      ),
    ) as {
      scripts?: Record<string, string>;
    };
    const scripts = shardsOf(pkg).flatMap(({ scripts }) => scripts);
    expect(scripts.filter((script) => script === "typecheck")).toEqual(["typecheck"]);
    const testSteps = scripts.filter(
      (script) => script !== "typecheck" && !script.startsWith("test:webkit"),
    );
    if (testSteps.join() === "test") return;
    expect(manifest.scripts?.test).toBe(
      testSteps.map((script) => `pnpm run ${script}`).join(" && "),
    );
  },
);

test("the real web app is checked in all browser shards whenever a dependency changes", () => {
  for (const path of ["packages/ui/package.json", "apps/tastik/contracts/package.json"]) {
    const planned = planShards(affectedPackages([path], realWorkspace), realWorkspace);
    expect(planned).toEqual(
      expect.arrayContaining([
        { shard: "tastik-web-chromium-1", packages: ["@tastik/web"] },
        { shard: "tastik-web-chromium-2", packages: ["@tastik/web"] },
        { shard: "tastik-web-webkit-1", packages: ["@tastik/web"] },
        { shard: "tastik-web-webkit-2", packages: ["@tastik/web"] },
      ]),
    );
  }
});
