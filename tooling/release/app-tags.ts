import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import semver from "semver";
import { macApps, type Product } from "./products.ts";

/**
 * Each iPhone app people can have is a tag on the commit it was made from, whose message is its
 * native fingerprint: `ios/<product>/<version>-<build>` for a build sent to TestFlight, and the same
 * with `-update.<number>` for each update sent over the air to that build.
 */
export interface IosBuild {
  readonly tag: string;
  readonly version: string;
  readonly build: number;
  /** Counts the updates sent to this build. 0 is the build itself. */
  readonly update: number;
  readonly fingerprint: string;
}

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();

export const iosTag = (
  product: Product,
  { version, build, update }: Pick<IosBuild, "version" | "build" | "update">,
) => `ios/${product}/${version}-${build}${update ? `-update.${update}` : ""}`;

/** Tags this commit as an app people have, for the releases and checks that come after it. */
export function recordIosTag(tag: string, fingerprint: string) {
  git("tag", "--annotate", tag, "--message", fingerprint);
  git("push", "--no-verify", "origin", `refs/tags/${tag}`);
}

export function parseBuilds(product: Product, tags: string): IosBuild[] {
  return tags
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [tag = "", fingerprint = ""] = line.split(" ");
      const [, version, build, update = "0"] =
        new RegExp(`^ios/${product}/(\\d+\\.\\d+\\.\\d+)-(\\d+)(?:-update\\.(\\d+))?$`).exec(tag) ??
        [];
      if (!version || !build || !/^[a-f0-9]{40}$/.test(fingerprint))
        throw new Error(`The tag ${tag} doesn't record an iPhone build and its fingerprint.`);
      return { tag, version, build: Number(build), update: Number(update), fingerprint };
    });
}

/**
 * The newest build of each version the server still answers, as its newest update left it. The older
 * ones are covered too, because each was checked against the one before it.
 */
export function newestOfEachVersion(builds: readonly IosBuild[], minimum: string): IosBuild[] {
  const newest = new Map<string, IosBuild>();
  const oldestFirst = builds.toSorted(
    (left, right) => left.build - right.build || left.update - right.update,
  );
  for (const build of oldestFirst)
    if (!semver.lt(build.version, minimum)) newest.set(build.version, build);
  return [...newest.values()].sort((left, right) => semver.compare(right.version, left.version));
}

/** Tastik's Mac app carries its own copy of the web app. Betas update themselves, so they're left out. */
export function macReleases(product: Product, tags: string, minimum: string): string[] {
  return tags.split("\n").filter((tag) => {
    const [, version] = new RegExp(`^${product}-v(\\d+\\.\\d+\\.\\d+)$`).exec(tag) ?? [];
    return version && !semver.lt(version, minimum);
  });
}

const readTags = (pattern: string, format: string) =>
  git("for-each-ref", `refs/tags/${pattern}`, `--format=${format}`);

function readIosTags(product: Product) {
  return readTags(`ios/${product}/`, "%(refname:strip=2) %(contents:subject)");
}

function fetchMissingTags(product: Product) {
  if (readIosTags(product)) return;
  const shallow = git("rev-parse", "--is-shallow-repository") === "true";
  const refs = ["ios/*", ...macApps.map((app) => `${app}-v*`)].map(
    (name) => `refs/tags/${name}:refs/tags/${name}`,
  );
  git("fetch", "--quiet", "--no-tags", ...(shallow ? ["--depth=1"] : []), "origin", ...refs);
}

function readMinimum(product: Product) {
  const file = new URL(`../../apps/${product}/contracts/src/app-version.json`, import.meta.url);
  return (JSON.parse(readFileSync(file, "utf8")) as { minimum: string }).minimum;
}

export function supportedBuilds(product: Product): IosBuild[] {
  fetchMissingTags(product);
  return newestOfEachVersion(parseBuilds(product, readIosTags(product)), readMinimum(product));
}

export function supportedMacReleases(product: Product): string[] {
  if (!macApps.some((app) => app === product)) return [];
  fetchMissingTags(product);
  const tags = readTags(`${product}-v*`, "%(refname:strip=2)");
  return macReleases(product, tags, readMinimum(product));
}
