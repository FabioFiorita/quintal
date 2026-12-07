import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Fails when a script, doc, skill or message in the repository runs `eas build` itself instead
 * of `pnpm build:ios`, which turns EAS capability sync off. Agents copy commands they find, so
 * one bare command teaches the build that strips the App IDs' capabilities.
 */

const command = /(?<![\w./-])eas(?:-cli(?:@[\w.^~-]+)?)?\s+build(?![\w:-])/;
/** git grep's extended regex for a line that may hold `command`; `bareEasBuilds` decides. */
const candidate = "eas(-cli[^[:space:]]*)?[[:space:]]+build";
const exempt = new Set([
  "tooling/checks/eas-build-command.ts",
  "tooling/checks/eas-build-command.spec.ts",
]);

export const easBuildMessage =
  "starts an iOS build with eas build directly. Start it with `pnpm build:ios --profile <profile>` from apps/<product>/mobile (tooling/release/build.ts), through the secret skill. That script sets EXPO_NO_CAPABILITY_SYNC=1, which eas-cli reads only from the shell that starts the build: a synced build turns off every capability the App ID holds that the build doesn't declare, such as the old apps' iCloud containers. It also checks the build's entitlements against tooling/release/apple-app-ids.ts first. Commands such as `eas build:list` are fine.";

export function bareEasBuilds(path: string, lineNumber: number, text: string): string[] {
  if (exempt.has(path) || !command.test(text)) return [];
  return [`${path}:${lineNumber} ${easBuildMessage}`];
}

export function easBuildCommandProblems(root: string): string[] {
  let output = "";
  try {
    output = execFileSync(
      "git",
      ["grep", "--untracked", "-I", "-n", "-z", "-E", candidate, "--", "."],
      { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
    );
  } catch (error) {
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
  return output
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      const [path = "", lineNumber = "0", text = ""] = line.split("\0");
      return bareEasBuilds(path, Number(lineNumber), text);
    });
}

if (import.meta.main) {
  const problems = easBuildCommandProblems(resolve(import.meta.dirname, "../.."));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
