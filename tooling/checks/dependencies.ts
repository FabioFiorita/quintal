import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface Manifest {
  readonly path: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
  readonly scripts?: Readonly<Record<string, string>>;
  readonly exports?: unknown;
}

interface Choice {
  readonly settled: string;
  readonly why: string;
  readonly instead: readonly (string | RegExp)[];
}

const catalogFile = "pnpm-workspace.yaml";

const addingATool =
  "A well-known library, or one people commonly use for the job, needs no approval: name it with its reason in the PR description. If it does the same job as a tool the repo already uses, ask the owner under the PR's Open questions instead.";

export const settledChoices: readonly Choice[] = [
  {
    settled: "Quintal is plain TypeScript, with Zod for data and Hono for HTTP, not Effect",
    why: "every product is written one way and agents copy what they find.",
    instead: ["effect", /^@effect\//],
  },
  {
    settled: "Data crossing an app boundary is validated with Zod",
    why: "the server and every client share one set of Zod contracts.",
    instead: [
      "yup",
      "joi",
      "valibot",
      "superstruct",
      "io-ts",
      "arktype",
      "runtypes",
      "ajv",
      "@sinclair/typebox",
    ],
  },
  {
    settled: "HTTP servers use Hono, with @hono/zod-openapi for the API",
    why: "Hono runs on Cloudflare Workers and publishes OpenAPI from the Zod contracts.",
    instead: [
      "express",
      "fastify",
      "koa",
      "@koa/router",
      "elysia",
      "itty-router",
      "h3",
      /^@nestjs\//,
    ],
  },
  {
    settled: "Servers run on Cloudflare Workers, deployed with wrangler",
    why: "every server deploys and runs locally the same way.",
    instead: ["@vercel/node", "@netlify/functions", "serverless"],
  },
  {
    settled: "Tables and queries use Drizzle ORM",
    why: "Drizzle maps D1 tables in TypeScript and generates plain SQL migrations.",
    instead: [
      "prisma",
      "@prisma/client",
      "kysely",
      "typeorm",
      "sequelize",
      "knex",
      "objection",
      /^@mikro-orm\//,
    ],
  },
  {
    settled: "Data lives in Cloudflare D1, reached through Drizzle",
    why: "the database sits next to the Worker, with nothing else to run.",
    instead: [
      "pg",
      "postgres",
      "mysql2",
      "better-sqlite3",
      "mongodb",
      "mongoose",
      "firebase",
      "firebase-admin",
      "@libsql/client",
      "@neondatabase/serverless",
      "@planetscale/database",
      "@supabase/supabase-js",
    ],
  },
  {
    settled: "Web apps route with TanStack Router, and mobile apps with Expo Router",
    why: "routes are typed and every web app is laid out the same way.",
    instead: [
      "react-router",
      "react-router-dom",
      "wouter",
      "@reach/router",
      "next",
      "react-router-native",
      "react-native-navigation",
      /^@remix-run\//,
    ],
  },
  {
    settled: "Marketing sites are built with Astro",
    why: "every site ships static pages in both languages, with React islands for the parts people try.",
    instead: [
      "gatsby",
      "@11ty/eleventy",
      "@docusaurus/core",
      "vitepress",
      "vuepress",
      "hexo",
      "gridsome",
      "nuxt",
      "@sveltejs/kit",
    ],
  },
  {
    settled: "Server data in screens comes from TanStack Query in the product's client package",
    why: "one cache and one loading and error pattern for every screen.",
    instead: ["swr", "urql", "react-query", "@apollo/client", "@reduxjs/toolkit"],
  },
  {
    settled: "Web animation uses UI SDK behaviors first and Motion for what they don't cover",
    why: "UI SDK already has the behaviors people use, and one animation library keeps motion consistent.",
    instead: [
      "framer-motion",
      "react-spring",
      /^@react-spring\//,
      "gsap",
      "animejs",
      "popmotion",
      "@formkit/auto-animate",
    ],
  },
  {
    settled: "Desktop apps use Electron",
    why: "the desktop app wraps the same web renderer on every platform.",
    instead: ["nw", "@neutralinojs/lib", /^@tauri-apps\//, /^@wailsio\//],
  },
  {
    settled: "Desktop apps are packaged with electron-builder",
    why: "one packager signs and builds every desktop app's installers from the built renderer.",
    instead: [/^@electron-forge\//, "@electron/packager", "electron-packager"],
  },
  {
    settled: "Mobile apps use Expo",
    why: "Expo builds, updates and tests every mobile app the same way.",
    instead: ["cordova", "@react-native-community/cli", /^@capacitor\//, /^@ionic\//],
  },
  {
    settled: "Web UI is styled with Tailwind v4 classes on the app's src/ui components",
    why: "one styling system that @shadcn/lint and tooling/lint/web-styles.ts can check.",
    instead: [
      "styled-components",
      "sass",
      "sass-embedded",
      "less",
      "stylus",
      "unocss",
      "bootstrap",
      "antd",
      "@stitches/react",
      "@pandacss/dev",
      "@mui/material",
      "@chakra-ui/react",
      "@mantine/core",
      /^@emotion\//,
      /^@vanilla-extract\//,
    ],
  },
  {
    settled: "Mobile UI is styled with Tailwind classes through Uniwind",
    why: "mobile screens share the web's Tailwind vocabulary, with one styling system to check.",
    instead: [
      "nativewind",
      "react-native-css-interop",
      "twrnc",
      "tailwind-rn",
      "react-native-unistyles",
      "tamagui",
      "dripsy",
      "native-base",
      "react-native-paper",
      "@shopify/restyle",
      /^@tamagui\//,
      /^@gluestack-ui\//,
    ],
  },
  {
    settled: "Sign-in uses Better Auth",
    why: "it runs inside the product's own Worker and D1 database, with one session model for web, desktop and mobile.",
    instead: [
      "next-auth",
      "lucia",
      "passport",
      "@supabase/auth-js",
      /^@auth\//,
      /^@clerk\//,
      /^@kinde-oss\//,
      /^@stackframe\//,
    ],
  },
  {
    settled: "Subscriptions go through RevenueCat",
    why: "one entitlement for the App Store, Google Play and the web, checked the same way on every surface.",
    instead: [
      "react-native-iap",
      "expo-iap",
      "expo-in-app-purchases",
      "react-native-adapty",
      "react-native-qonversion",
      /^@adapty\//,
      /^@superwall\//,
      /^@qonversion\//,
    ],
  },
  {
    settled: "Translations use i18next, only inside the product's i18n package",
    why: "translation keys are typed in one place for every surface.",
    instead: ["react-intl", "next-intl", "typesafe-i18n", /^@formatjs\//, /^@lingui\//],
  },
  {
    settled: "Tests run on Vitest, in browser mode for UI",
    why: "one runner for unit, server and browser tests.",
    instead: [
      "jest",
      "ts-jest",
      "mocha",
      "ava",
      "jasmine",
      "cypress",
      "@playwright/test",
      /^@jest\//,
    ],
  },
  {
    settled: "Linting and formatting use oxlint and oxfmt",
    why: "one fast toolchain, with the repository's own rules as oxlint plugins.",
    instead: ["eslint", "prettier", "dprint", "xo", "standard", /^@biomejs\//],
  },
];

interface VersionLimit {
  readonly names: readonly string[];
  readonly belowMajor: number;
  readonly why: string;
}

export const versionLimits: readonly VersionLimit[] = [
  {
    names: ["react-native-purchases", "react-native-purchases-ui"],
    belowMajor: 12,
    why: "version 12 installs on iOS only through Swift Package Manager, while the mobile apps install their native modules with CocoaPods (Expo SDK 58 supports SPM only as a preview), so pod install fails on EAS. Move the app to Swift Package Manager before raising it.",
  },
];

const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const builtCode = /\.(?:[cm]?jsx?|d\.[cm]?ts)$/;
const serverManifest = /^apps\/[^/]+\/server\/package\.json$/;
const plainServerFile = /^\.\/(?!.*\.\.\/)(?:.*\/)?(?:domain|[^/]*\.pure)\.ts$/;

function rejectedBy(name: string): Choice | undefined {
  return settledChoices.find(({ instead }) =>
    instead.some((pattern) =>
      typeof pattern === "string" ? pattern === name : pattern.test(name),
    ),
  );
}

function rejection(name: string, choice: Choice, where: string): string {
  return `${where} lists ${name}. ${choice.settled}, because ${choice.why} Use that instead of ${name}. Replacing a settled choice, or adding a tool that does the same job as one the repo uses, needs the owner's approval.`;
}

function exportTargets(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).flatMap(exportTargets);
}

export function dependencyProblems(
  manifests: readonly Manifest[],
  catalog: Readonly<Record<string, string>>,
): string[] {
  const problems: string[] = [];

  for (const [name, version] of Object.entries(catalog)) {
    const choice = rejectedBy(name);
    if (choice) problems.push(rejection(name, choice, `The catalog in ${catalogFile}`));
    const limit = versionLimits.find(({ names }) => names.includes(name));
    if (limit && Number.parseInt(version, 10) >= limit.belowMajor) {
      problems.push(
        `The catalog in ${catalogFile} pins ${name} to ${version}. Keep it below ${limit.belowMajor}.0.0: ${limit.why}`,
      );
    }
    if (!exactVersion.test(version)) {
      problems.push(
        `The catalog in ${catalogFile} pins ${name} to "${version}". Pin one exact version, like "1.2.3", so every install and every product runs the same release.`,
      );
    }
  }

  for (const manifest of manifests) {
    const groups = [
      manifest.dependencies,
      manifest.devDependencies,
      manifest.optionalDependencies,
      manifest.peerDependencies,
    ];
    for (const [name, specifier] of groups.flatMap((group) => Object.entries(group ?? {}))) {
      const choice = rejectedBy(name);
      if (choice) {
        problems.push(rejection(name, choice, manifest.path));
        continue;
      }
      if (specifier.startsWith("workspace:")) continue;
      if (specifier !== "catalog:") {
        problems.push(
          `${manifest.path} asks for ${name}@${specifier}. Dependencies come from the catalog in ${catalogFile}. Write "catalog:" and, if ${name} isn't there yet, pin its exact version in the catalog. ${addingATool}`,
        );
      } else if (!(name in catalog)) {
        problems.push(
          `${manifest.path} asks for ${name} from the catalog, but ${catalogFile} doesn't list it. Pin its exact version in the catalog. ${addingATool}`,
        );
      }
    }

    for (const target of exportTargets(manifest.exports).filter((path) => builtCode.test(path))) {
      problems.push(
        `${manifest.path} exports ${target}. Packages export their TypeScript source, with no build step between packages. Point the export at the .ts or .tsx file.`,
      );
    }

    const domainEntry =
      serverManifest.test(manifest.path) && manifest.exports && typeof manifest.exports === "object"
        ? (manifest.exports as Record<string, unknown>)["./domain"]
        : undefined;
    for (const target of exportTargets(domainEntry).filter((path) => !plainServerFile.test(path))) {
      problems.push(
        `${manifest.path} exports ./domain from ${target}. The owner decided on 2026-12-04 that a client's local adapter may run the server's ./domain entry, so it must stay plain TypeScript: a domain.ts or .pure.ts file inside the server, which the import-boundaries lint lets import only other domain.ts and .pure.ts files. Point ./domain at the server's root domain.ts and re-export the feature domain.ts and .pure.ts files from it.`,
      );
    }
  }

  return problems;
}

export function readWorkspace(directory: string, patterns: readonly string[]): Manifest[] {
  return globSync(
    patterns.map((pattern) => `${pattern}/package.json`),
    { cwd: directory },
  )
    .sort()
    .map((path) => ({
      ...(JSON.parse(readFileSync(join(directory, path), "utf8")) as Omit<Manifest, "path">),
      path,
    }));
}

export const checkWorkflowFile = ".github/workflows/check.yml";

export function browserImageProblems(
  workflow: string,
  catalog: Readonly<Record<string, string>>,
): string[] {
  const playwright = catalog["playwright"];
  if (!playwright) return [];
  const problems: string[] = [];
  const expected = `mcr.microsoft.com/playwright:v${playwright}-noble`;
  const image = /mcr\.microsoft\.com\/playwright:\S+/.exec(workflow)?.[0];
  if (image !== expected) {
    problems.push(
      `${checkWorkflowFile} runs the shard job in ${image ?? "no Playwright image"}, but the catalog in ${catalogFile} pins playwright to ${playwright}. The job runs in Playwright's own image so WebKit's system libraries and the browsers come preinstalled, and each image carries only the browsers its Playwright version expects. Set the shard job's container to ${expected}.`,
    );
  }
  if (image && !/^\s*options:.*--init\b/m.test(workflow)) {
    problems.push(
      `${checkWorkflowFile} runs the shard job's container without --init. GitHub starts the container with a process that never reaps exited children, so the verify tools' stop waits for processes that already ended. Add --init to the container's options.`,
    );
  }
  return problems;
}

export interface InstallConfig {
  readonly workspaceDir?: string;
  readonly workspacePackagePatterns?: readonly string[];
  readonly catalogs?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export function checkInstall(config: InstallConfig): void {
  if (!config.workspaceDir) return;
  const manifests = [
    ...readWorkspace(config.workspaceDir, ["."]),
    ...readWorkspace(config.workspaceDir, config.workspacePackagePatterns ?? []),
  ];
  const catalog = config.catalogs?.default ?? {};
  const workflow = join(config.workspaceDir, checkWorkflowFile);
  const problems = [
    ...dependencyProblems(manifests, catalog),
    ...(existsSync(workflow) ? browserImageProblems(readFileSync(workflow, "utf8"), catalog) : []),
  ];
  if (problems.length > 0) {
    throw new Error(`Quintal's dependency check failed:\n- ${problems.join("\n- ")}`);
  }
}
