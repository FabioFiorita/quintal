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
  if (environment !== "development" && environment !== "production")
    throw new Error("Choose development or production.");
  if (trigger.rehearseRollback && environment !== "development")
    throw new Error("Rollback rehearsals run only in development.");
  const version = versionOf(product);
  if (trigger.macBuild && environment !== "production")
    throw new Error("A signed Mac build is for production.");
  if (trigger.macBuild && trigger.refType === "tag") {
    const beta = trigger.refName.match(/-beta\.([1-9]\d*)$/)?.[1];
    const desktopVersion = beta ? `${version}-beta.${beta}` : version;
    if (trigger.refName !== `${product}-v${desktopVersion}`)
      throw new Error(
        `The Mac release tag must match ${product}-v${version} or ${product}-v${version}-beta.N.`,
      );
    return { product, version: desktopVersion, environment };
  } else if (trigger.refType !== "branch" || trigger.refName !== "main") {
    throw new Error("Deploy from main.");
  }
  return { product, version, environment };
}

/** Whether the Check workflow passed on a commit of main. */
export function passedCheck(commit: string, repository: string | undefined) {
  const runs = `repos/${repository}/actions/workflows/check.yml/runs?head_sha=${commit}&event=push&status=success`;
  const count = execFileSync("gh", ["api", runs, "--jq", ".total_count"], { encoding: "utf8" });
  return count.trim() !== "0";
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
    const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
    const commit = git("rev-parse", "HEAD").trim();
    try {
      git("merge-base", "--is-ancestor", commit, "origin/main");
    } catch {
      throw new Error(
        `${commit} isn't on main. Release only commits that reached main through a pull request.`,
      );
    }
    if (!passedCheck(commit, env.REPOSITORY))
      throw new Error(
        `The Check workflow hasn't passed on ${commit} on main yet. Wait for it, then re-run this workflow.`,
      );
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
