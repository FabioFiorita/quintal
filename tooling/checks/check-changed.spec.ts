import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import {
  affectedPackages,
  holdMachineCheckLock,
  planShards,
  readWorkspace,
  shardsOf,
  shards,
  type WorkspacePackage,
} from "./check-changed.ts";
import { readReferences } from "./check-changed-references.ts";
import { readLock } from "./machine-lock.ts";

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
  "package.json",
  "tooling/checks/check-changed.ts",
  "tooling/checks/check-changed-references.ts",
  ".github/workflows/check.yml",
  ".github/actions/setup/action.yml",
  "apps/example/removed/package.json",
  "packages/data-extra/index.ts",
])("uses the full check for %s, which decides what runs or belongs to no package", (path) => {
  expect(affectedPackages(["apps/example/site/README.md", path], workspace)).toBe("full");
});

test.each([
  "AGENTS.md",
  "apps/example/AGENTS.md",
  "apps/example/web/README.md",
  "packages/data/README.md",
  "tooling/README.md",
  ".agents/skills/verify-web/SKILL.md",
])("documentation in %s selects no packages, leaving lint and format checks", (path) => {
  expect(affectedPackages([path], workspace)).toEqual([]);
});

test("documentation beside a code change only adds the code's packages", () => {
  expect(
    affectedPackages(
      ["CLAUDE.md", "apps/example/AGENTS.md", "packages/data/src/index.ts"],
      workspace,
    ),
  ).toEqual(["@example/desktop", "@example/web", "@example/server", "@example/data"]);
});

test("markdown in a marketing site is site content, so it checks the site", () => {
  expect(affectedPackages(["apps/example/site/src/content/launch.md"], workspace)).toEqual([
    "@example/site",
  ]);
});

test("an empty diff selects no packages", () => {
  expect(affectedPackages([], workspace)).toEqual([]);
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

test.each(["packages/ui/src/button.tsx", "apps/tastik/contracts/src/lists/schemas.ts"])(
  "a change to %s, which the web app depends on, plans all web browser shards",
  (path) => {
    expect(plannedShards([path])).toEqual(
      expect.arrayContaining([
        "tastik-web-chromium-1",
        "tastik-web-chromium-2",
        "tastik-web-webkit-1",
        "tastik-web-webkit-2",
      ]),
    );
  },
);

test("a Capshug change plans no web browser shards", () => {
  expect(plannedShards(["apps/capshug/server/src/app.ts"])).toEqual(["repo", "capshug"]);
});

test.each([
  "tooling/checks/open-questions.ts",
  "tooling/checks/check-changed.spec.ts",
  ".agents/skills/verify-web/cli.ts",
  ".github/workflows/release.yml",
  ".oxlintrc.json",
  "knip.jsonc",
  "lefthook.yml",
])("a change to %s, which no app uses, runs the tooling tests and repository lint", (path) => {
  expect(plannedShards([path])).toEqual(["repo", "shared"]);
  expect(affectedPackages([path], products)).toEqual(["@quintal/tooling"]);
});

test("a change to the studio checks only the studio", () => {
  const path = "tooling/studio/src/example.tsx";
  const selected = affectedPackages([path], realWorkspace, references);
  expect(selected).toEqual(["@quintal/studio"]);
  expect(planShards(selected, realWorkspace).map(({ shard }) => shard)).toEqual(["repo", "shared"]);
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

const realWorkspace = readWorkspace();
const workspacePackages = realWorkspace.filter(({ directory }) => directory !== "");
const references = readReferences(
  resolve(import.meta.dirname, "../.."),
  realWorkspace.map(({ directory }) => directory),
);

test.each([
  ["tooling/checks/ios-entitlements.ts", ["@capshug/mobile", "@quintal/tooling", "@tastik/mobile"]],
  ["tooling/release/deploy.ts", ["@quintal/tooling"]],
])("changing %s checks the packages whose typecheck or tests use it", (path, packages) => {
  const selected = affectedPackages([path], realWorkspace, references);
  expect(selected).toHaveLength(packages.length);
  expect(selected).toEqual(expect.arrayContaining(packages));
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

test("every workspace package belongs to a shard that has packages to check", () => {
  const owners = new Set(
    workspacePackages.flatMap((pkg) => shardsOf(pkg).map(({ shard }) => shard)),
  );
  expect(shards.filter((shard) => shard !== "repo" && !owners.has(shard))).toEqual([]);
});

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
    const testSteps = scripts.filter((script) => script !== "typecheck");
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

test("a check takes over the machine lock a crashed check left behind", async () => {
  const directory = mkdtempSync(join(tmpdir(), "check-lock-"));
  const lock = join(directory, "check-changed.lock");
  const crashed = spawnSync(process.execPath, ["--version"]).pid!;
  writeFileSync(lock, JSON.stringify({ pid: crashed, owner: "crashed", command: "old check" }));
  await holdMachineCheckLock(lock);
  expect(readLock(lock)).toMatchObject({
    pid: process.pid,
    command: expect.stringContaining("pnpm check:changed in "),
  });
  rmSync(directory, { recursive: true });
});
