import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { macApps, products, type Environment, type MacApp, type Product } from "./products.ts";

export interface Trigger {
  readonly event: string;
  readonly refType: string;
  readonly refName: string;
  readonly product: string;
  readonly environment: string;
  readonly macBuild: boolean;
  readonly rehearseRollback: boolean;
}

export interface Target {
  readonly product: Product | MacApp;
  readonly version: string;
  readonly environment: Environment;
}

export function releaseTarget(
  trigger: Trigger,
  versionOf: (product: Product | MacApp) => string,
): Target {
  const macTagPush = trigger.event === "push" && trigger.macBuild && trigger.refType === "tag";
  if (trigger.event !== "workflow_dispatch" && !macTagPush)
    throw new Error("Start the workflow manually.");
  const choices: readonly (Product | MacApp)[] = trigger.macBuild ? macApps : products;
  const chosen = macTagPush ? trigger.refName.split("-v")[0] : trigger.product;
  const product = choices.find((choice) => choice === chosen);
  if (!product) throw new Error(`Choose ${choices.join(" or ")}.`);
  const environment = trigger.environment;
  if (environment !== "preview" && environment !== "production")
    throw new Error("Choose preview or production.");
  if (trigger.rehearseRollback && environment !== "preview")
    throw new Error("Rollback rehearsals run only in Preview.");
  const version = versionOf(product);
  if (trigger.macBuild && environment !== "production")
    throw new Error("A Mac release is for production. The Preview app comes from preview.yml.");
  if (trigger.macBuild && trigger.refType === "tag") {
    if (trigger.refName !== `${product}-v${version}`)
      throw new Error(`The Mac release tag must match ${product}-v${version}.`);
  } else if (trigger.refType !== "branch" || trigger.refName !== "main") {
    throw new Error("Deploy from main.");
  }
  return { product, version, environment };
}

/** Whether the Check workflow passed on a commit of main. */
export function passedCheck(commit: string, repository = "{owner}/{repo}") {
  const runs = `repos/${repository}/actions/workflows/check.yml/runs?head_sha=${commit}&event=push&status=success`;
  const count = execFileSync("gh", ["api", runs, "--jq", ".total_count"], { encoding: "utf8" });
  return count.trim() !== "0";
}

/** The checked out commit, once it is on main and the Check workflow passed on it. */
export function requireMain(root: URL, repository?: string, checked = passedCheck) {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const commit = git("rev-parse", "HEAD").trim();
  try {
    git("merge-base", "--is-ancestor", commit, "origin/main");
  } catch {
    throw new Error(
      `${commit} isn't on main. Release only commits that reached main through a pull request.`,
    );
  }
  if (!checked(commit, repository))
    throw new Error(
      `The Check workflow hasn't passed on ${commit} on main yet. Wait for it, then run this again.`,
    );
  return commit;
}

/** Preview has only main in it, because its owner may be using it. Its workflows start from main. */
export function requireMainByHand(
  root: URL,
  shell: Readonly<Record<string, string | undefined>>,
  checked = passedCheck,
) {
  if (shell.CI === "true") return;
  if (execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" }) !== "")
    throw new Error(
      "Preview takes only what is on main, and this checkout has uncommitted changes.",
    );
  requireMain(root, undefined, checked);
}

if (import.meta.main) {
  const root = new URL("../../", import.meta.url);
  const env = process.env;
  try {
    const target = releaseTarget(
      {
        event: env.EVENT ?? "",
        refType: env.REF_TYPE ?? "",
        refName: env.REF_NAME ?? "",
        product: env.PRODUCT ?? "",
        environment: env.TARGET_ENVIRONMENT ?? "",
        macBuild: env.MAC_BUILD === "true",
        rehearseRollback: env.REHEARSE_ROLLBACK === "true",
      },
      (product) =>
        (
          JSON.parse(
            readFileSync(new URL(`apps/${product}/contracts/src/app-version.json`, root), "utf8"),
          ) as { version: string }
        ).version,
    );
    const commit = requireMain(root, env.REPOSITORY);
    if (env.GITHUB_OUTPUT)
      appendFileSync(
        env.GITHUB_OUTPUT,
        Object.entries(target)
          .map(([key, value]) => `${key}=${value}\n`)
          .join(""),
      );
    console.log(`${target.product} ${target.version} at ${commit} for ${target.environment}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
