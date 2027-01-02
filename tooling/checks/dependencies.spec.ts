import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { checkInstall, dependencyProblems, readWorkspace, type Manifest } from "./dependencies.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const catalog = { hono: "4.13.23", zod: "4.6.7", "@ui-sdk/react": "0.1.0-beta.19" };

function manifest(fields: Omit<Manifest, "path">): Manifest {
  return { path: "apps/demo/server/package.json", ...fields };
}

function repositoryCatalog(heading = /^catalog:\n((?: {2}.+\n)+)/m): Record<string, string> {
  const yaml = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");
  const block = heading.exec(yaml)?.[1] ?? "";
  return Object.fromEntries(
    block
      .trimEnd()
      .split("\n")
      .map((line) => /^ +"?([^":]+)"?: (\S+)$/.exec(line)?.slice(1, 3) ?? [line, ""]),
  );
}

test.each([
  ["effect", "not Effect"],
  ["@effect/platform", "not Effect"],
  ["express", "Hono"],
  ["pg", "Cloudflare D1"],
  ["react-native-iap", "RevenueCat"],
  ["framer-motion", "UI SDK behaviors first and Motion"],
])("%s in a package fails and names the settled choice", (name, settled) => {
  const problems = dependencyProblems([manifest({ dependencies: { [name]: "catalog:" } })], {
    ...catalog,
    [name]: "1.0.0",
  });
  expect(problems).toHaveLength(2);
  expect(problems[1]).toContain(`apps/demo/server/package.json lists ${name}.`);
  expect(problems[1]).toContain(settled);
  expect(problems[1]).toContain("needs the owner's approval");
});

test("RevenueCat's React Native SDK stays on a version CocoaPods can install", () => {
  const problems = (version: string) =>
    dependencyProblems([], {
      "react-native-purchases": version,
      "react-native-purchases-ui": version,
    });
  expect(problems("12.1.0")).toEqual([
    expect.stringContaining("pins react-native-purchases to 12.1.0. Keep it below 12.0.0"),
    expect.stringContaining("pins react-native-purchases-ui to 12.1.0. Keep it below 12.0.0"),
  ]);
  expect(problems("11.1.1")).toEqual([]);
});

test("a version written in a package instead of the catalog fails", () => {
  expect(
    dependencyProblems([manifest({ devDependencies: { "left-pad": "^1.3.0" } })], catalog),
  ).toEqual([
    expect.stringContaining("asks for left-pad@^1.3.0. Dependencies come from the catalog"),
  ]);
});

test("a package may take one library from a catalog with a name, which pins it exactly too", () => {
  const asks = (specifier: string) => [manifest({ dependencies: { "left-pad": specifier } })];
  const next = { "left-pad": "2.0.0-rc.1" };
  expect(dependencyProblems(asks("catalog:next"), catalog, { next })).toEqual([]);
  expect(dependencyProblems(asks("catalog:other"), catalog, { next })).toEqual([
    expect.stringContaining("asks for left-pad@catalog:other"),
  ]);
  expect(dependencyProblems([], catalog, { next: { "left-pad": "next" } })).toEqual([
    expect.stringContaining('pins left-pad to "next"'),
  ]);
});

test.each(["^4.13.23", "latest"])("a catalog range like %s fails", (range) => {
  expect(dependencyProblems([], { ...catalog, hono: range })).toEqual([
    expect.stringContaining(`pins hono to "${range}". Pin one exact version`),
  ]);
});

test("an export that points at built JavaScript or declarations fails", () => {
  expect(
    dependencyProblems(
      [
        manifest({
          exports: { ".": { import: "./dist/index.js", types: "./dist/index.d.ts" } },
        }),
      ],
      catalog,
    ),
  ).toEqual([
    expect.stringContaining("exports ./dist/index.js. Packages export their TypeScript source"),
    expect.stringContaining("exports ./dist/index.d.ts."),
  ]);
});

function runInstallHook(config: object) {
  return spawnSync(
    process.execPath,
    [
      "--input-type=commonjs",
      "--eval",
      "require(process.argv[1]).hooks.updateConfig(JSON.parse(process.argv[2]));",
      join(root, ".pnpmfile.cjs"),
      JSON.stringify(config),
    ],
    { encoding: "utf8" },
  );
}

test("pnpm's install hook reads the workspace from disk and refuses a ruled-out tool", () => {
  const directory = mkdtempSync(join(tmpdir(), "quintal-dependencies-"));
  try {
    mkdirSync(join(directory, "apps/demo/web"), { recursive: true });
    writeFileSync(join(directory, "package.json"), JSON.stringify({ name: "root" }));
    writeFileSync(
      join(directory, "apps/demo/web/package.json"),
      JSON.stringify({ name: "@demo/web", dependencies: { "react-router": "catalog:" } }),
    );
    const config = {
      workspaceDir: directory,
      workspacePackagePatterns: ["apps/*/*"],
      catalogs: { default: { "react-router": "7.0.0" } },
    };
    expect(() => checkInstall(config)).toThrow(
      /apps\/demo\/web\/package\.json lists react-router\. Web apps route with TanStack Router/,
    );
    const refused = runInstallHook(config);
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toMatch(/apps\/demo\/web\/package\.json lists react-router/);
    writeFileSync(
      join(directory, "apps/demo/web/package.json"),
      JSON.stringify({ name: "@demo/web", dependencies: { zod: "catalog:" } }),
    );
    const accepted = runInstallHook({ ...config, catalogs: { default: { zod: "4.0.0" } } });
    expect(accepted.stderr).toBe("");
    expect(accepted.status).toBe(0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Quintal's own packages and catalog pass", () => {
  const manifests = [
    ...readWorkspace(root, ["."]),
    ...readWorkspace(root, ["apps/*/*", "packages/*", "tooling"]),
  ];
  expect(manifests.map(({ path }) => path)).toContain("tooling/package.json");
  expect(Object.keys(repositoryCatalog())).toContain("zod");
  const nodeSqlite = repositoryCatalog(/^ {2}node-sqlite:\n((?: {4}.+\n)+)/m);
  const named = { "node-sqlite": nodeSqlite };
  expect(dependencyProblems(manifests, repositoryCatalog(), named)).toEqual([]);
});
