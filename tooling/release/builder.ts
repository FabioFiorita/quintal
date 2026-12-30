import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

/**
 * Picks where an iPhone build runs. Expo's free plan makes 15 a month for every app together, faster
 * than GitHub's Mac, and refuses the next one. After that GitHub's Mac builds, with no such limit.
 */

export interface ExpoUsage {
  readonly builds: { readonly ios: { readonly plan: { used: number; limit: number } } };
}

export function builderFor({ builds }: ExpoUsage): "expo" | "github" {
  const { used, limit } = builds.ios.plan;
  return used < limit ? "expo" : "github";
}

if (import.meta.main) {
  const args = ["account:usage", "fabiofiorita", "--json", "--non-interactive"];
  const usage = JSON.parse(
    execFileSync("eas", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }),
  ) as ExpoUsage;
  const builder = builderFor(usage);
  const { used, limit } = usage.builds.ios.plan;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `builder=${builder}\n`);
  console.log(`Expo made ${used} of this month's ${limit} iPhone builds, so ${builder} builds.`);
}
