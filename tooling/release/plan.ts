import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { products, readWrangler, type Environment, type Product } from "./deploy.ts";

/**
 * The release workflow's first job: what this run releases, where, and whether it may. A product
 * tag `<product>-v<version>` releases that version to production; starting the workflow by hand
 * from main rehearses the product's release against development.
 */

export interface Trigger {
  readonly event: string;
  readonly refType: string;
  readonly refName: string;
  /** The product chosen when the workflow is started by hand. */
  readonly product: string;
}

export interface Target {
  readonly product: Product;
  readonly version: string;
  readonly environment: Environment;
  readonly tag: string;
}

const tagPattern = /^(tastik|capshug)-v(\d+\.\d+\.\d+)$/;

export function releaseTarget(trigger: Trigger, versionOf: (product: Product) => string): Target {
  if (trigger.event === "push" && trigger.refType === "tag") {
    const [, product, version] = tagPattern.exec(trigger.refName) ?? [];
    if (!product || !version)
      throw new Error(
        `The tag ${trigger.refName} isn't a release tag. A release tag is <product>-v<major.minor.patch>, such as tastik-v5.0.1.`,
      );
    const fileVersion = versionOf(product as Product);
    if (fileVersion !== version)
      throw new Error(
        `The tag ${trigger.refName} says ${version}, but apps/${product}/contracts/src/app-version.json says ${fileVersion}. The tag must name the version the code carries, so every surface reports the same one. Delete the tag, merge the version change, and tag that commit.`,
      );
    return {
      product: product as Product,
      version,
      environment: "production",
      tag: trigger.refName,
    };
  }
  if (trigger.event === "workflow_dispatch") {
    if (trigger.refType !== "branch" || trigger.refName !== "main")
      throw new Error(
        `A rehearsal runs from main, not ${trigger.refName}, so it rehearses what the next tag would release.`,
      );
    if (!products.includes(trigger.product as Product))
      throw new Error(`Choose the product to rehearse: ${products.join(" or ")}.`);
    const product = trigger.product as Product;
    const version = versionOf(product);
    return { product, version, environment: "development", tag: `${product}-v${version}` };
  }
  throw new Error(
    `The release workflow starts from a release tag or by hand, not from ${trigger.event}.`,
  );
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
    const passed = execFileSync(
      "gh",
      [
        "api",
        `repos/${env.REPOSITORY}/actions/workflows/check.yml/runs?head_sha=${commit}&event=push&status=success`,
        "--jq",
        ".total_count",
      ],
      { encoding: "utf8" },
    ).trim();
    if (passed === "0")
      throw new Error(
        `The Check workflow hasn't passed on ${commit} on main yet. Wait for it, then re-run this workflow.`,
      );
    const origin = readWrangler(new URL(`apps/${target.product}/server/`, root)).env?.[
      target.environment
    ]?.vars?.ORIGIN;
    const outputs = { ...target, commit, url: origin ?? "" };
    if (env.GITHUB_OUTPUT)
      appendFileSync(
        env.GITHUB_OUTPUT,
        Object.entries(outputs)
          .map(([key, value]) => `${key}=${value}\n`)
          .join(""),
      );
    console.log(
      target.environment === "production"
        ? `Releasing ${target.product} ${target.version} (${commit}) to production after the owner approves.`
        : `Rehearsing ${target.product} ${target.version} (${commit}) against development; tagging it ${target.tag} would release it.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
