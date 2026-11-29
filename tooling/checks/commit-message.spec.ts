import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isConventionalCommit } from "./commit-message.ts";

describe("isConventionalCommit", () => {
  it.each([
    "feat: add thing",
    "fix(api): handle a missing value",
    "docs!: remove the old guide",
    "style: align fields",
    "refactor(ui)!: simplify the layout",
    "perf: avoid a second read",
    "test: cover retry",
    "build: update the compiler",
    "ci: run tests",
    "chore: update tooling\r\n\r\nExplain why.",
    "revert: restore the original behavior",
    "Merge branch 'main'",
    'Revert "feat: add thing"',
    "fixup! update stuff",
    "squash! update stuff",
  ])("accepts %j", (message) => {
    expect(isConventionalCommit(message)).toBe(true);
  });

  it.each([
    "update stuff",
    "feature: add thing",
    "Feat: add thing",
    "feat(): add thing",
    "feat(api: add thing",
    "feat(api)!:add thing",
    "feat!!: add thing",
    "feat: ",
    "feat:   ",
    "feat: \nsubject on the second line",
    "\nfeat: add thing",
    "Mergeable change",
    "Revert feat: add thing",
    "fixup!update stuff",
    "squash!update stuff",
    "",
  ])("rejects %j", (message) => {
    expect(isConventionalCommit(message)).toBe(false);
  });
});

describe("commit message command", () => {
  const script = fileURLToPath(new URL("./commit-message.ts", import.meta.url));

  it.each([
    ["ci: run checks on pull requests", 0],
    ["update stuff", 1],
    ["", 1],
  ])("checks %j from COMMIT_MESSAGE", (message, status) => {
    const result = spawnSync(process.execPath, [script], {
      encoding: "utf8",
      env: { ...process.env, COMMIT_MESSAGE: message },
    });

    expect(result.status).toBe(status);
    expect(result.stderr).toEqual(
      status === 0 ? "" : expect.stringContaining("Use a Conventional Commit subject"),
    );
  });
});
