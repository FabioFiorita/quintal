import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { passedCheck } from "./plan.ts";
import { deployed, type Deployed } from "./products.ts";

/** The tag on the commit a product's Preview apps were last made from. Its Mac app's release has it too. */
const previewTag = (product: Deployed) => `${product}-preview`;

/** What a product's apps are made of. Preview stays as it is while nothing here changes. */
const madeOf = (product: Deployed) => [`apps/${product}`, "packages", "pnpm-lock.yaml"];

/** The Preview Mac app's version says when it was made, so the newest is always the highest. */
export const previewVersion = (made: Date) =>
  [
    made.getUTCFullYear(),
    (made.getUTCMonth() + 1) * 100 + made.getUTCDate(),
    made.getUTCHours() * 100 + made.getUTCMinutes(),
  ].join(".");

export function previewProducts(
  asked: string | undefined,
  hasChanged: (product: Deployed) => boolean,
): readonly Deployed[] {
  if (!asked || asked === "all") return deployed.filter(hasChanged);
  const product = deployed.find((name) => name === asked);
  if (!product) throw new Error(`Choose all, ${deployed.join(", ")}.`);
  return [product];
}

if (import.meta.main) {
  const cwd = new URL("../../", import.meta.url);
  const { PRODUCT, REPOSITORY, GITHUB_OUTPUT } = process.env;
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const commit = git("rev-parse", "HEAD");
  const hasChanged = (product: Deployed) =>
    git("tag", "--list", previewTag(product)) === "" ||
    git("diff", "--name-only", previewTag(product), commit, "--", ...madeOf(product)) !== "";

  let products = previewProducts(PRODUCT, hasChanged);
  if (products.length > 0 && !passedCheck(commit, REPOSITORY)) {
    console.log(`The Check workflow hasn't passed on ${commit}, so Preview stays as it is.`);
    products = [];
  }
  const version = previewVersion(new Date());
  console.log(`Preview ${version} at ${commit}: ${products.join(", ") || "nothing to update"}.`);
  if (GITHUB_OUTPUT)
    appendFileSync(GITHUB_OUTPUT, `products=${JSON.stringify(products)}\nversion=${version}\n`);
}
