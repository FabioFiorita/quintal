import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import semver from "semver";
import type { Product } from "./products.ts";

/**
 * Each iPhone build sent to TestFlight is a tag on the commit it was made from,
 * `ios/<product>/<version>-<build>`, whose message is the build's native fingerprint.
 */
export interface IosBuild {
  readonly tag: string;
  readonly version: string;
  readonly build: number;
  readonly fingerprint: string;
}

export const iosBuildTag = (
  product: Product,
  { version, build }: Pick<IosBuild, "version" | "build">,
) => `ios/${product}/${version}-${build}`;

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();

export function parseBuilds(product: Product, tags: string): IosBuild[] {
  return tags
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [tag = "", fingerprint = ""] = line.split(" ");
      const [, version, build] =
        new RegExp(`^ios/${product}/(\\d+\\.\\d+\\.\\d+)-(\\d+)$`).exec(tag) ?? [];
      if (!version || !build || !/^[a-f0-9]{40}$/.test(fingerprint))
        throw new Error(`The tag ${tag} doesn't record an iPhone build and its fingerprint.`);
      return { tag, version, build: Number(build), fingerprint };
    });
}

/** The newest build of each version the server still answers. */
export function newestOfEachVersion(builds: readonly IosBuild[], minimum: string): IosBuild[] {
  const newest = new Map<string, IosBuild>();
  for (const build of builds) {
    if (semver.lt(build.version, minimum)) continue;
    if (build.build > (newest.get(build.version)?.build ?? 0)) newest.set(build.version, build);
  }
  return [...newest.values()].sort((left, right) => semver.compare(right.version, left.version));
}

function readTags(product: Product) {
  return git(
    "for-each-ref",
    `refs/tags/ios/${product}/`,
    "--format=%(refname:strip=2) %(contents:subject)",
  );
}

export function supportedBuilds(product: Product): IosBuild[] {
  if (!readTags(product)) {
    const shallow = git("rev-parse", "--is-shallow-repository") === "true";
    const refs = "refs/tags/ios/*:refs/tags/ios/*";
    git("fetch", "--quiet", "--no-tags", ...(shallow ? ["--depth=1"] : []), "origin", refs);
  }
  const { minimum } = JSON.parse(
    readFileSync(
      new URL(`../../apps/${product}/contracts/src/app-version.json`, import.meta.url),
      "utf8",
    ),
  ) as { minimum: string };
  return newestOfEachVersion(parseBuilds(product, readTags(product)), minimum);
}
