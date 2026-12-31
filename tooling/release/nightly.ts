import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { passedCheck } from "./plan.ts";

/** What Porcelain's apps are made of. A night without a change here makes no nightly. */
const madeOf = ["apps/porcelain", "packages", "pnpm-lock.yaml"];

export function nextNightly(version: string, tags: readonly string[]) {
  const prefix = `porcelain-v${version}-beta.`;
  const numbers = tags
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => Number(tag.slice(prefix.length)))
    .filter(Number.isInteger);
  const last = Math.max(0, ...numbers);
  return { last: last === 0 ? undefined : `${prefix}${last}`, next: `${prefix}${last + 1}` };
}

if (import.meta.main) {
  const root = new URL("../../", import.meta.url);
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const { version } = JSON.parse(
    readFileSync(new URL("apps/porcelain/contracts/src/app-version.json", root), "utf8"),
  ) as { version: string };
  const { last, next } = nextNightly(version, git("tag", "--list", "porcelain-v*").split("\n"));
  const commit = git("rev-parse", "HEAD");
  if (last && git("diff", "--name-only", last, commit, "--", ...madeOf) === "") {
    console.log(`Nothing in Porcelain changed since ${last}.`);
  } else if (!passedCheck(commit, process.env.REPOSITORY)) {
    console.log(`The Check workflow hasn't passed on ${commit}, so there is no nightly.`);
  } else {
    console.log(`${next} at ${commit}.`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `tag=${next}\n`);
  }
}
