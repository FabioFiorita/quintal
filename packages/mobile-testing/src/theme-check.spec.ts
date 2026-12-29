import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { phoneThemeProblems } from "./theme-check.ts";

const repository = fileURLToPath(new URL("../../../", import.meta.url));
const tastik = join(repository, "apps/tastik/mobile");
const tastikTheme = readFileSync(join(tastik, "src/ui/theme.css"), "utf8");
const made: string[] = [];

afterEach(() => {
  for (const directory of made.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function phoneAppWithTheme(theme: string) {
  const product = mkdtempSync(join(repository, "apps/.theme-check-"));
  made.push(product);
  const app = join(product, "mobile");
  mkdirSync(join(app, "src/ui"), { recursive: true });
  writeFileSync(join(app, "src/ui/theme.css"), theme);
  return app;
}

test("names a token the theme leaves out", () => {
  const app = phoneAppWithTheme(
    tastikTheme.replace(/^\s*--muted-foreground:.*$/gm, "").replace(/^\s*--radius-4xl:.*$/m, ""),
  );
  expect(phoneThemeProblems(app).missingTokens).toEqual(["--muted-foreground", "--radius-4xl"]);
});

test("leaves the mark colors to the apps that draw marks", () => {
  const app = phoneAppWithTheme(tastikTheme.replace(/^\s*--mark-.*$/gm, ""));
  expect(phoneThemeProblems(app).missingTokens).toEqual([]);
});

test("names a color the app reads and no theme defines", () => {
  const app = phoneAppWithTheme(tastikTheme);
  writeFileSync(
    join(app, "src/ui/ring.ts"),
    'export const ring = ["--color-border", "--color-edge"];',
  );
  expect(phoneThemeProblems(app).unknownColors).toEqual(["--color-edge"]);
});

test("names the shared phone files the theme doesn't scan", () => {
  const app = phoneAppWithTheme(tastikTheme.replace(/^@import .*$/m, ""));
  expect(phoneThemeProblems(app).unscannedFiles).toEqual(
    expect.arrayContaining([
      "packages/auth/src/mobile/sign-in.tsx",
      "packages/ui/src/mobile/button.tsx",
    ]),
  );
});
