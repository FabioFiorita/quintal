import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const anonymousAnalyticsMessage =
  'PostHog stays strictly anonymous, so the App Store privacy label can say "Data Not Linked to You": it gets a random ID and never an account ID, email or person profile. Don\'t call identify or pass a distinctId, don\'t attach $posthogUserId to RevenueCat, and keep person_profiles (personProfiles) at "never".';

const anonymousRules: readonly { pattern: RegExp; found: string }[] = [
  { pattern: /\.\s*identify\s*\(/, found: "calls .identify(" },
  { pattern: /\$posthogUserId/, found: "sets $posthogUserId" },
  { pattern: /\bdistinctId\s*:/, found: "passes PostHog a distinctId" },
  {
    pattern: /\b(?:person_profiles|personProfiles)\s*:\s*(?!["']never["']|false\b)[^\s,}]/,
    found: 'sets person profiles to something other than "never"',
  },
];

export function anonymousAnalyticsProblems(path: string, source: string): string[] {
  return source
    .split("\n")
    .flatMap((text, index) =>
      anonymousRules
        .filter(({ pattern }) => pattern.test(text))
        .map(({ found }) => `${path}:${index + 1} ${found}. ${anonymousAnalyticsMessage}`),
    );
}

const sourceFile = /\.(?:[cm]?[jt]sx?|json|jsonc)$/;
const testFile = /\.spec\.[cm]?[jt]sx?$/;
const hiddenFolder = /(?:^|\/)\.[^/]+\//;

export function trackedFiles(root: string) {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps", "packages"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter(
      (path) =>
        sourceFile.test(path) &&
        !testFile.test(path) &&
        !hiddenFolder.test(path) &&
        existsSync(join(root, path)),
    );
}

export function repositoryPrivacyProblems(root: string): string[] {
  return trackedFiles(root)
    .filter((path) => !path.endsWith(".json") && !path.endsWith(".jsonc"))
    .flatMap((path) => anonymousAnalyticsProblems(path, readFileSync(join(root, path), "utf8")));
}

if (import.meta.main) {
  const problems = repositoryPrivacyProblems(fileURLToPath(new URL("../../", import.meta.url)));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exitCode = 1;
}
