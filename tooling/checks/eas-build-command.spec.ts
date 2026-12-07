import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { bareEasBuilds, easBuildCommandProblems } from "./eas-build-command.ts";

test.each([
  "secret expo -- eas build --platform ios --profile preview",
  "Build first with `eas build --platform ios` from apps/tastik/mobile",
  "EXPO_NO_CAPABILITY_SYNC=1 eas build -p ios",
  "npx eas build",
  "eas  build",
  "npx eas-cli build --platform ios",
  "pnpm dlx eas-cli@latest build -p ios",
])("refuses %j", (line) => {
  expect(bareEasBuilds("docs.md", 3, line)).toEqual([
    expect.stringMatching(/^docs\.md:3 starts an iOS build .*pnpm build:ios --profile/),
  ]);
});

test.each([
  "eas build:list --channel preview --platform ios",
  "eas build:view",
  "secret expo -- pnpm build:ios --profile preview",
  "node tooling/release/build.ts --app tastik",
  "an EAS Build profile",
  "overseas building",
  "@expo/eas-build-job",
  "npx eas-cli build:list",
])("allows %j", (line) => {
  expect(bareEasBuilds("docs.md", 1, line)).toEqual([]);
});

const scratch = new URL("../.verify/", import.meta.url);
let repo: string | undefined;
afterEach(() => {
  if (repo) rmSync(repo, { recursive: true, force: true });
});

test("finds a bare command in tracked and new files of a repository", () => {
  mkdirSync(scratch, { recursive: true });
  repo = mkdtempSync(join(scratch.pathname, "eas-build-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  writeFileSync(join(repo, "README.md"), "Run `eas build:list` to see builds.\n");
  expect(easBuildCommandProblems(repo)).toEqual([]);
  writeFileSync(join(repo, "notes.md"), "One line.\nsecret expo -- eas build --profile preview\n");
  expect(easBuildCommandProblems(repo)).toEqual([
    expect.stringMatching(/^notes\.md:2 starts an iOS build/),
  ]);
});
