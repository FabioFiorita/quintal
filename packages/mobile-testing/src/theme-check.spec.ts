import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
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

test("Tastik's theme defines every token the shared phone screens use and scans their files", () => {
  expect(phoneThemeProblems(tastik)).toEqual({ missingTokens: [], unscannedFiles: [] });
});

test("names a token the theme leaves out", () => {
  const app = phoneAppWithTheme(
    tastikTheme
      .replace(/^\s*--color-muted-foreground:.*$/m, "")
      .replace(/^\s*--radius-4xl:.*$/m, ""),
  );
  expect(phoneThemeProblems(app).missingTokens).toEqual([
    "--color-muted-foreground",
    "--radius-4xl",
  ]);
});

test("a variable outside the theme doesn't count as the token", () => {
  const app = phoneAppWithTheme(tastikTheme.replace("--color-muted:", "--colour-muted:"));
  expect(phoneThemeProblems(app).missingTokens).toEqual(["--color-muted"]);
});

test("names the shared phone files the theme doesn't scan", () => {
  const app = phoneAppWithTheme(tastikTheme.replace(/^@source .*$/m, ""));
  expect(phoneThemeProblems(app).unscannedFiles).toEqual(
    expect.arrayContaining([
      "packages/auth/src/mobile/sign-in.tsx",
      "packages/ui/src/mobile/button.tsx",
    ]),
  );
});

test("names the app's own files the theme doesn't scan", () => {
  const app = phoneAppWithTheme(tastikTheme.replace('@source "../**/*.{ts,tsx}";', ""));
  mkdirSync(join(app, "src/features/list"), { recursive: true });
  writeFileSync(join(app, "src/features/list/add-item.tsx"), "");
  writeFileSync(join(app, "src/ui/button.tsx"), "");
  expect(phoneThemeProblems(app).unscannedFiles).toEqual([
    `${relative(repository, app)}/src/features/list/add-item.tsx`,
  ]);
});
