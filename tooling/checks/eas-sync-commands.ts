import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * Fails when a script, doc, skill or message in the repository runs `eas build` or
 * `eas credentials` itself instead of `pnpm build:ios` or `pnpm credentials:ios`, which turn EAS
 * capability sync off. Agents copy commands they find, so one bare command teaches the run that
 * strips the App IDs' capabilities.
 */

const command = /(?<![\w./-])eas(?:-cli(?:@[\w.^~-]+)?)?\s+(build(?![\w:-])|credentials(?![\w-]))/;
/** git grep's extended regex for a line that may hold `command`; `bareEasSyncCommands` decides. */
const candidate = "eas(-cli[^[:space:]]*)?[[:space:]]+(build|credentials)";
const exempt = new Set([
  "tooling/checks/eas-sync-commands.ts",
  "tooling/checks/eas-sync-commands.spec.ts",
]);

const decision =
  "That script sets EXPO_NO_CAPABILITY_SYNC=1, which eas-cli reads only from the shell that runs it: with sync on, a build or a credentials setup turns off every capability the App ID holds that the build doesn't declare, such as the old apps' iCloud containers. The owner manages the App IDs by hand, as tooling/release/apple-app-ids.ts records.";

export const easSyncMessages = {
  build: `starts an iOS build with eas build directly. Start it with \`pnpm build:ios --profile <profile>\` from apps/<product>/mobile (tooling/release/build.ts), through the secret skill. ${decision} It also checks the build's entitlements against that list first. Commands such as \`eas build:list\` are fine.`,
  credentials: `sets up credentials with eas credentials directly. Run \`pnpm credentials:ios\` from apps/<product>/mobile (tooling/release/credentials.ts), through the secret skill, instead. ${decision}`,
} as const;

export function bareEasSyncCommands(path: string, lineNumber: number, text: string): string[] {
  if (exempt.has(path)) return [];
  const match = command.exec(text);
  if (!match) return [];
  return [`${path}:${lineNumber} ${easSyncMessages[match[1] as keyof typeof easSyncMessages]}`];
}

export function easSyncCommandProblems(root: string): string[] {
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
      return bareEasSyncCommands(path, Number(lineNumber), text);
    });
}

if (import.meta.main) {
  const problems = easSyncCommandProblems(resolve(import.meta.dirname, "../.."));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
