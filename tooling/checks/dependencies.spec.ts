import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  browserImageProblems,
  checkInstall,
  checkWorkflowFile,
  dependencyProblems,
  readWorkspace,
  type Manifest,
} from "./dependencies.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));
const catalog = { hono: "4.13.23", zod: "4.6.7", "@ui-sdk/react": "0.1.0-beta.19" };

function manifest(fields: Omit<Manifest, "path">): Manifest {
  return { path: "apps/demo/server/package.json", ...fields };
}

function repositoryCatalog(): Record<string, string> {
  const yaml = readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");
  const block = /^catalog:\n((?: {2}.+\n)+)/m.exec(yaml)?.[1] ?? "";
  return Object.fromEntries(
    block
      .trimEnd()
      .split("\n")
      .map((line) => /^ {2}"?([^":]+)"?: (\S+)$/.exec(line)?.slice(1, 3) ?? [line, ""]),
  );
}

test("dependencies from the catalog and the workspace pass", () => {
  expect(
    dependencyProblems(
      [
        manifest({
          dependencies: { hono: "catalog:", "@demo/contracts": "workspace:*" },
          devDependencies: { "@ui-sdk/react": "catalog:" },
          exports: { ".": "./src/index.ts", "./ui": { types: "./src/ui.tsx" } },
        }),
      ],
      catalog,
    ),
  ).toEqual([]);
});

test.each([
  ["effect", "not Effect"],
  ["@effect/platform", "not Effect"],
  ["valibot", "validated with Zod"],
  ["express", "Hono"],
  ["@vercel/node", "Cloudflare Workers"],
  ["@prisma/client", "Drizzle ORM"],
  ["pg", "Cloudflare D1"],
  ["react-router-dom", "TanStack Router"],
  ["react-native-navigation", "Expo Router"],
  ["gatsby", "Astro"],
  ["@11ty/eleventy", "Astro"],
  ["swr", "TanStack Query"],
  ["@tauri-apps/api", "Electron"],
  ["@capacitor/core", "Expo"],
  ["@electron-forge/cli", "electron-builder"],
  ["nativewind", "Uniwind"],
  ["@tamagui/core", "Uniwind"],
  ["@clerk/clerk-expo", "Better Auth"],
  ["react-native-iap", "RevenueCat"],
  ["@emotion/react", "Tailwind v4"],
  ["framer-motion", "UI SDK behaviors first and Motion"],
  ["@react-spring/web", "UI SDK behaviors first and Motion"],
  ["react-intl", "i18next"],
  ["jest", "Vitest"],
  ["prettier", "oxlint and oxfmt"],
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

test("a ruled-out tool in the catalog fails even when no package uses it", () => {
  expect(dependencyProblems([], { ...catalog, effect: "3.19.0" })).toEqual([
    expect.stringMatching(/^The catalog in pnpm-workspace\.yaml lists effect\. .*not Effect/),
  ]);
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

test("a catalog reference to a tool the catalog doesn't list fails", () => {
  expect(
    dependencyProblems([manifest({ dependencies: { "left-pad": "catalog:" } })], catalog),
  ).toEqual([
    expect.stringContaining(
      "doesn't list it. Pin its exact version in the catalog. A well-known library",
    ),
  ]);
});

test.each(["^4.13.23", "~4.13.23", "4.x", "latest", ">=4"])(
  "a catalog range like %s fails",
  (range) => {
    expect(dependencyProblems([], { ...catalog, hono: range })).toEqual([
      expect.stringContaining(`pins hono to "${range}". Pin one exact version`),
    ]);
  },
);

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

test("a server's domain entry must be a plain domain.ts or .pure.ts file", () => {
  const exportsDomain = (target: string) => manifest({ exports: { "./domain": target } });
  expect(
    dependencyProblems(
      [exportsDomain("./domain.ts"), exportsDomain("./src/features/doses/plan.pure.ts")],
      catalog,
    ),
  ).toEqual([]);
  expect(
    dependencyProblems(
      [
        exportsDomain("./src/features/medicines/store.ts"),
        exportsDomain("./src/../../web/src/domain.ts"),
      ],
      catalog,
    ),
  ).toEqual([
    expect.stringContaining("exports ./domain from ./src/features/medicines/store.ts."),
    expect.stringContaining("exports ./domain from ./src/../../web/src/domain.ts."),
  ]);
});

test("an app's runtime entry and stylesheet exports pass", () => {
  expect(
    dependencyProblems(
      [
        {
          path: "apps/demo/mobile/package.json",
          main: "expo-router/entry",
          exports: { "./tokens.css": "./tokens.css", "./app.json": "./app.json" },
        } as Manifest,
      ],
      catalog,
    ),
  ).toEqual([]);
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

test("the shard job's Playwright image must match the catalog's Playwright", () => {
  const job = (image: string, options = "--user 1001 --init") =>
    `jobs:\n  shard:\n    container:\n      image: ${image}\n      options: ${options}\n`;
  expect(
    browserImageProblems(job("mcr.microsoft.com/playwright:v1.65.1-noble"), {
      playwright: "1.65.1",
    }),
  ).toEqual([]);
  expect(
    browserImageProblems(job("mcr.microsoft.com/playwright:v1.65.0-noble"), {
      playwright: "1.65.1",
    }),
  ).toEqual([
    expect.stringContaining(
      "runs the shard job in mcr.microsoft.com/playwright:v1.65.0-noble, but the catalog in pnpm-workspace.yaml pins playwright to 1.65.1",
    ),
  ]);
  expect(
    browserImageProblems(job("mcr.microsoft.com/playwright:v1.65.1-noble", "--user 1001"), {
      playwright: "1.65.1",
    }),
  ).toEqual([expect.stringContaining("without --init. GitHub starts the container")]);
  expect(browserImageProblems("jobs: {}", { playwright: "1.65.1" })).toEqual([
    expect.stringContaining(
      "Set the shard job's container to mcr.microsoft.com/playwright:v1.65.1-noble",
    ),
  ]);
});

test("Quintal's own packages and catalog pass", () => {
  const manifests = [
    ...readWorkspace(root, ["."]),
    ...readWorkspace(root, ["apps/*/*", "packages/*", "tooling"]),
  ];
  expect(manifests.map(({ path }) => path)).toContain("tooling/package.json");
  expect(Object.keys(repositoryCatalog())).toContain("zod");
  expect(dependencyProblems(manifests, repositoryCatalog())).toEqual([]);
  expect(
    browserImageProblems(readFileSync(join(root, checkWorkflowFile), "utf8"), repositoryCatalog()),
  ).toEqual([]);
});
