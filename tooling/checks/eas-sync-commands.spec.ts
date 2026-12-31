import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { bareEasSyncCommands, easSyncCommandProblems } from "./eas-sync-commands.ts";

test.each([
  "secret expo -- eas build --platform ios --profile development",
  "Build first with `eas build --platform ios` from apps/tastik/mobile",
  "npx eas-cli build --platform ios",
  "pnpm dlx eas-cli@latest build -p ios",
])("refuses %j", (line) => {
  expect(bareEasSyncCommands("docs.md", 3, line)).toEqual([
    expect.stringMatching(/^docs\.md:3 starts an iOS build .*pnpm build:ios --profile/),
  ]);
});

test.each([
  "eas build:list --channel development --platform ios",
  "secret expo -- pnpm build:ios --profile development",
  "an EAS Build profile",
  "overseas building",
])("allows %j", (line) => {
  expect(bareEasSyncCommands("docs.md", 1, line)).toEqual([]);
});

test.each([
  "secret expo -- eas credentials",
  "npx eas-cli credentials:configure-build",
  "eas credentials:configure-build --profile development",
])("refuses %j", (line) => {
  expect(bareEasSyncCommands("docs.md", 3, line)).toEqual([
    expect.stringMatching(/^docs\.md:3 sets up credentials .*pnpm credentials:ios/),
  ]);
});

const scratch = new URL("../.verify/", import.meta.url);
let repo: string | undefined;
afterEach(() => {
  if (repo) rmSync(repo, { recursive: true, force: true });
});

test("finds a bare command in tracked and new files of a repository", () => {
  mkdirSync(scratch, { recursive: true });
  repo = mkdtempSync(join(scratch.pathname, "eas-sync-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  writeFileSync(join(repo, "README.md"), "Run `eas build:list` to see builds.\n");
  expect(easSyncCommandProblems(repo)).toEqual([]);
  writeFileSync(
    join(repo, "notes.md"),
    "One line.\nsecret expo -- eas build --profile development\nThen eas credentials.\n",
  );
  expect(easSyncCommandProblems(repo)).toEqual([
    expect.stringMatching(/^notes\.md:2 starts an iOS build/),
    expect.stringMatching(/^notes\.md:3 sets up credentials/),
  ]);
});
