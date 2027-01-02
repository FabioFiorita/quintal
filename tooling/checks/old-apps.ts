import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { supportedBuilds, supportedMacReleases } from "../release/app-tags.ts";
import { products, shipsOnAndroid } from "../release/products.ts";

const oldAppsMessage =
  "People keep an app for weeks after a newer one is out, and the server answers all of them, so it changes only by adding. Take the first of these that works: make the change optional; keep the old address and add a new version of that one address, as Tastik's chat-v1 does; or, with the owner's yes, raise `minimum` in the product's app-version.json, which stops the older apps until people update.";

interface Change {
  readonly id: string;
  readonly text: string;
  readonly operation?: string;
  readonly path?: string;
}

function newErrorCode({ id, text }: Change) {
  return (
    id === "response-property-enum-value-added" &&
    /to the `error` response property for the response status `[45]\d\d`/.test(text)
  );
}

const root = fileURLToPath(new URL("../../", import.meta.url));

export function breakingChanges(before: string, after: string): string[] {
  const changes = JSON.parse(
    execFileSync(
      join(root, "tooling/node_modules/.bin/oasdiff"),
      ["breaking", before, after, "--format", "json"],
      { cwd: root, encoding: "utf8" },
    ),
  ) as Change[];
  return changes
    .filter((change) => !newErrorCode(change))
    .map(({ operation, path, text }) => `${operation} ${path} ${text}`);
}

if (import.meta.main) {
  const problems = products.flatMap((product) => {
    const file = `apps/${product}/server/openapi.json`;
    const builds = supportedBuilds(product);
    const hasNoBuildYet = product === "porcelain";
    if (!builds.length && !hasNoBuildYet)
      return [`No tag records an iPhone build of ${product} people can still use.`];
    const android = shipsOnAndroid(product) ? supportedBuilds(product, "android") : [];
    const phones = [...builds, ...android].map(({ tag }) => tag);
    return [...phones, ...supportedMacReleases(product)].flatMap((tag) =>
      breakingChanges(`${tag}:${file}`, file).map((change) => `${tag} would break: ${change}`),
    );
  });
  if (problems.length) {
    console.error([...problems, oldAppsMessage].join("\n"));
    process.exitCode = 1;
  }
}
