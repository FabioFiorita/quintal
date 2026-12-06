import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";
import { hookBypass } from "./hook-bypass.ts";

test.each([
  ["git push --no-verify", "runs git push --no-verify"],
  ["git push origin HEAD --no-verify", "runs git push --no-verify"],
  ["git push --no-verif", "runs git push --no-verify"],
  ["git commit --no-verify -m 'fix: x'", "runs git commit --no-verify"],
  ["git commit -n -m 'fix: x'", "runs git commit -n, which is --no-verify"],
  ["git commit -anm 'fix: x'", "runs git commit -n, which is --no-verify"],
  ["git merge --no-verify main", "runs git merge --no-verify"],
  ["git commit -m 'fix: x' && git push --no-verify", "runs git push --no-verify"],
  ["pnpm format; git push --no-verify origin main", "runs git push --no-verify"],
  ["(cd apps/web && git push --no-verify)", "runs git push --no-verify"],
  ["cd /repo\ngit push --no-verify 2>&1 | tail -5", "runs git push --no-verify"],
  ["GIT_TRACE=1 git -C /repo push --no-verify", "runs git push --no-verify"],
  ["/usr/bin/git push --no-verify", "runs git push --no-verify"],
  ["env git push --no-verify", "runs git push --no-verify"],
  ["bash -c 'git push --no-verify'", "runs git push --no-verify"],
  ['echo "$(git push --no-verify)"', "runs git push --no-verify"],
  ["git -c core.hooksPath=/dev/null push", "points core.hooksPath elsewhere"],
  ["git config core.hooksPath /tmp/none", "changes core.hooksPath"],
  ["LEFTHOOK=0 git push", "sets LEFTHOOK=0"],
  ["export LEFTHOOK=0; git push", "sets LEFTHOOK=0"],
])("refuses %j", (command, reason) => {
  expect(hookBypass(command)).toBe(reason);
});

test.each([
  "git push",
  "git push -u origin HEAD",
  "git push -n origin HEAD",
  "git push --verify",
  "git commit -m 'fix: x'",
  "git commit -am 'docs: never run git push --no-verify'",
  "git commit -m 'ci: explain' -m 'agents may not use --no-verify'",
  "git commit -F message.txt",
  `git commit -m "$(cat <<'EOF'\nfix: refuse --no-verify\n\nRunning git push --no-verify skips checks.\nEOF\n)"`,
  "gh pr create --title 'fix: x' --body 'Blocks git push --no-verify and git commit -n.'",
  "cat <<'EOF' > notes.md\ngit push --no-verify\nEOF\ngit push",
  "grep -rn -- '--no-verify' tooling",
  "echo git push --no-verify",
  "# git push --no-verify\ngit status",
  "git log -n 5",
  "git diff --stat > /dev/null",
  "LEFTHOOK_VERBOSE=1 git push",
])("allows %j", (command) => {
  expect(hookBypass(command)).toBeUndefined();
});

test("the hook script blocks a refused command with exit status 2 and explains the fix", () => {
  const run = (command: string) =>
    spawnSync(process.execPath, [new URL("./hook-bypass.ts", import.meta.url).pathname], {
      input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
      encoding: "utf8",
    });
  const refused = run("git commit -m 'fix: x' && git push --no-verify");
  expect(refused.status).toBe(2);
  expect(refused.stderr).toContain("This command runs git push --no-verify");
  expect(refused.stderr).toContain("fix what it reports");
  const allowed = run("git push");
  expect([allowed.status, allowed.stderr]).toEqual([0, ""]);
});
