import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { missingFolders, replacedLists, rulesNotOn, type LintConfig } from "./lint-config.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const readJson = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8")) as unknown;
const config = readJson(".oxlintrc.json") as LintConfig;

const paths = [
  "apps/tastik/web/src/list.tsx",
  "apps/tastik/web/src/list.spec.tsx",
  "apps/tastik/mobile/src/list.tsx",
  "packages/ui/src/mobile/logo.tsx",
];
const timers = { globals: [{ name: "setTimeout" }] };
const both = { globals: [{ name: "setTimeout" }, { name: "fetch" }] };

test("refuses a folder or file no path has, one name of the braces at a time", () => {
  const files = ["apps/*/{web,mobil}/src/**/*.{ts,tsx}", "**/*.spec.{ts,tsx}"];
  const excludeFiles = ["packages/ui/src/mobile/{logo,icon}.tsx"];
  expect(missingFolders({ overrides: [{ files, excludeFiles }] }, paths)).toEqual([
    expect.stringContaining("names apps/*/mobil/src/**,"),
    expect.stringContaining("names packages/ui/src/mobile/icon.tsx,"),
  ]);
});

test("refuses a restricted list that a later block replaces, and accepts one that repeats it", () => {
  const specs = { files: ["**/*.spec.tsx"], rules: { "no-restricted-globals": ["error", timers] } };
  const web = (options: object) => ({
    files: ["apps/*/web/**/*.tsx"],
    rules: { "no-restricted-globals": ["error", options] },
  });
  expect(
    replacedLists({ overrides: [specs, web({ globals: [{ name: "fetch" }] })] }, paths),
  ).toEqual([
    expect.stringMatching(
      /no longer refuses setTimeout in apps\/tastik\/web\/src\/list\.spec\.tsx/,
    ),
  ]);
  expect(replacedLists({ overrides: [specs, web(both)] }, paths)).toEqual([]);
});

test("refuses a rule of ours that the config never turns on", () => {
  const rules = { "ui-rules/no-pulse": "error", "ui-rules/no-dashes": "off" };
  expect(
    rulesNotOn({ overrides: [{ files: [], rules }] }, ["ui-rules/no-pulse", "ui-rules/no-dashes"]),
  ).toEqual([expect.stringContaining("ui-rules/no-dashes")]);
});

test("product rules that cover apps also cover shared code in packages/", () => {
  const uncovered = config.overrides
    .filter(({ rules }) =>
      Object.keys(rules ?? {}).some(
        (rule) =>
          rule !== "product-rules/no-mutation-cache" &&
          /^(?:product-rules|jsx-a11y|shadcn)\//.test(rule),
      ),
    )
    .filter(({ files }) => !files.some((glob) => glob.startsWith("packages/")))
    .map(({ files }) => files.join(", "));
  expect(uncovered).toEqual([]);
});

test("the repository lint ignores an app folder's own config that turns rules off", () => {
  const { scripts } = readJson("package.json") as { scripts: Record<string, string> };
  const main = scripts["lint"]?.split("&&").find((pass) => pass.trim().startsWith("oxlint"));
  const fixture = mkdtempSync(join(tmpdir(), "lint-config-"));
  const site = join(fixture, "apps/sample/site");
  try {
    for (const shared of [".oxlintrc.json", "tooling/lint"])
      cpSync(join(root, shared), join(fixture, shared), { recursive: true });
    for (const packages of ["node_modules", "tooling/node_modules"])
      symlinkSync(join(root, packages), join(fixture, packages));
    mkdirSync(join(site, "src"), { recursive: true });
    const rules = { "product-rules/no-source-comments": "off" };
    writeFileSync(join(site, ".oxlintrc.json"), JSON.stringify({ rules }));
    writeFileSync(join(site, "src/ready.ts"), "// Explain the setup.\nexport const ready = true;");
    const oxlint = fileURLToPath(
      new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")),
    );
    const args = [...main!.trim().split(/\s+/).slice(1), "--format", "unix"];
    const { stdout } = spawnSync(process.execPath, [oxlint, ...args, "apps/sample/site/src"], {
      cwd: fixture,
      encoding: "utf8",
    });
    expect(stdout).toMatch(/src\/ready\.ts:1:.*\(no-source-comments\)/);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("the Hermes rule covers every workspace package the mobile apps bundle", () => {
  const hermes = config.overrides.find(({ rules }) =>
    JSON.stringify(rules?.["no-restricted-properties"] ?? []).includes("toSorted"),
  );
  expect(hermes, ".oxlintrc.json restricts what Hermes lacks").toBeDefined();
  const mobileApps = readdirSync(join(root, "apps")).filter((product) =>
    existsSync(join(root, "apps", product, "mobile/package.json")),
  );
  const bundled = mobileApps.flatMap((product) => {
    const manifest = JSON.parse(
      readFileSync(join(root, "apps", product, "mobile/package.json"), "utf8"),
    ) as { dependencies?: Record<string, string> };
    const workspace = Object.entries(manifest.dependencies ?? {})
      .filter(([, version]) => version.startsWith("workspace:"))
      .map(([name]) => name);
    const parts = workspace
      .filter((name) => name.startsWith(`@${product}/`))
      .map((name) => name.replace(`@${product}/`, ""));
    const shared = workspace
      .filter((name) => !name.startsWith(`@${product}/`))
      .flatMap((name) => {
        const directory = `packages/${name.split("/").at(-1)}`;
        const { exports } = JSON.parse(
          readFileSync(join(root, directory, "package.json"), "utf8"),
        ) as { exports: Record<string, string> };
        return Object.entries(exports)
          .filter(
            ([entry]) =>
              !entry.endsWith("/server") &&
              !entry.endsWith("/testing") &&
              !entry.endsWith("/web") &&
              !entry.startsWith("./web/") &&
              !entry.startsWith("./server/") &&
              !entry.startsWith("./build/") &&
              !entry.startsWith("./shadcn/"),
          )
          .map(([, target]) => join(directory, dirname(target), "sample.ts"));
      });
    const clientManifest = join(root, "apps", product, "client/package.json");
    const client = (
      existsSync(clientManifest) ? JSON.parse(readFileSync(clientManifest, "utf8")) : {}
    ) as { dependencies?: Record<string, string> };
    const serverRules = Object.hasOwn(client.dependencies ?? {}, `@${product}/server`)
      ? [
          `apps/${product}/server/domain.ts`,
          `apps/${product}/server/src/features/sample/domain.ts`,
          `apps/${product}/server/src/features/sample/rules.pure.ts`,
        ]
      : [];
    return [
      ...["mobile", ...parts].map((part) => `apps/${product}/${part}/src/sample.ts`),
      ...shared,
      ...serverRules,
    ];
  });
  expect(mobileApps.length).toBeGreaterThan(0);
  expect(bundled.filter((path) => !hermes!.files.some((glob) => matchesGlob(path, glob)))).toEqual(
    [],
  );
});
