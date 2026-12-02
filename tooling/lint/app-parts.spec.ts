import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import {
  browserParts,
  frontendParts,
  partsGlob,
  repositoryAppPaths,
  unknownAppParts,
  webUiParts,
} from "./app-parts.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));

test("a made-up kind of app part fails and names the folder", () => {
  expect(
    unknownAppParts([
      "apps/demo/landing/package.json",
      "apps/demo/landing/src/index.ts",
      "apps/demo/web/package.json",
      "apps/.lint-snippet-a1b2c3/jobs/rpc.ts",
    ]),
  ).toEqual([
    "apps/demo/landing is a new kind of app part. Ask the owner; once approved, add it to the list in tooling/lint/app-parts.ts and make the lint rules cover it.",
  ]);
});

test("every app part in the repository is a known kind", () => {
  expect(unknownAppParts(repositoryAppPaths(root))).toEqual([]);
});

test("the lint overrides cover the same front-end parts as the list", () => {
  const config = JSON.parse(
    readFileSync(new URL("../../.oxlintrc.json", import.meta.url), "utf8"),
  ) as {
    overrides: { files: string[] }[];
  };
  const globs = config.overrides.flatMap((override) => override.files);
  expect(globs).toContain(`${partsGlob(frontendParts)}/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}`);
  expect(globs).toContain(`${partsGlob(frontendParts)}/**/*.spec.{ts,tsx}`);
  expect(globs).toContain(`${partsGlob(browserParts)}/**/*.{jsx,tsx}`);
  expect(globs).toContain(`${partsGlob(webUiParts)}/src/**/*.{tsx,jsx}`);
});
