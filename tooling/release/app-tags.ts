import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import semver from "semver";
import { macApps, type PhonePlatform, type Product } from "./products.ts";

export interface PhoneBuild {
  readonly tag: string;
  readonly version: string;
  readonly build: number;
  readonly update: number;
  readonly fingerprint: string;
}

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();

export const phoneTag = (
  platform: PhonePlatform,
  product: Product,
  { version, build, update }: Pick<PhoneBuild, "version" | "build" | "update">,
) => `${platform}/${product}/${version}-${build}${update ? `-update.${update}` : ""}`;

export function recordPhoneTag(tag: string, fingerprint: string) {
  git("tag", "--annotate", tag, "--message", fingerprint);
  git("push", "--no-verify", "origin", `refs/tags/${tag}`);
}

export function parseBuilds(platform: PhonePlatform, product: Product, tags: string): PhoneBuild[] {
  return tags
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [tag = "", fingerprint = ""] = line.split(" ");
      const [, version, build, update = "0"] =
        new RegExp(
          `^${platform}/${product}/(\\d+\\.\\d+\\.\\d+)-(\\d+)(?:-update\\.(\\d+))?$`,
        ).exec(tag) ?? [];
      if (!version || !build || !/^[a-f0-9]{40}$/.test(fingerprint))
        throw new Error(`The tag ${tag} doesn't record a phone build and its fingerprint.`);
      return { tag, version, build: Number(build), update: Number(update), fingerprint };
    });
}

export function newestOfEachVersion(builds: readonly PhoneBuild[], minimum: string): PhoneBuild[] {
  const newest = new Map<string, PhoneBuild>();
  const oldestFirst = builds.toSorted(
    (left, right) => left.build - right.build || left.update - right.update,
  );
  for (const build of oldestFirst)
    if (!semver.lt(build.version, minimum)) newest.set(build.version, build);
  return [...newest.values()].sort((left, right) => semver.compare(right.version, left.version));
}

export function macReleases(product: Product, tags: string, minimum: string): string[] {
  return tags.split("\n").filter((tag) => {
    const [, version] = new RegExp(`^${product}-v(\\d+\\.\\d+\\.\\d+)$`).exec(tag) ?? [];
    return version && !semver.lt(version, minimum);
  });
}

const readTags = (pattern: string, format: string) =>
  git("for-each-ref", `refs/tags/${pattern}`, `--format=${format}`);

function readPhoneTags(platform: PhonePlatform, product: Product) {
  return readTags(`${platform}/${product}/`, "%(refname:strip=2) %(contents:subject)");
}

function fetchMissingTags(platform: PhonePlatform, product: Product) {
  if (readPhoneTags(platform, product)) return;
  const shallow = git("rev-parse", "--is-shallow-repository") === "true";
  const refs = [`${platform}/*`, ...macApps.map((app) => `${app}-v*`)].map(
    (name) => `refs/tags/${name}:refs/tags/${name}`,
  );
  git("fetch", "--quiet", "--no-tags", ...(shallow ? ["--depth=1"] : []), "origin", ...refs);
}

function readMinimum(product: Product) {
  const file = new URL(`../../apps/${product}/contracts/src/app-version.json`, import.meta.url);
  return (JSON.parse(readFileSync(file, "utf8")) as { minimum: string }).minimum;
}

export function supportedBuilds(product: Product, platform: PhonePlatform = "ios"): PhoneBuild[] {
  fetchMissingTags(platform, product);
  const builds = parseBuilds(platform, product, readPhoneTags(platform, product));
  return newestOfEachVersion(builds, readMinimum(product));
}

export function supportedMacReleases(product: Product): string[] {
  if (!macApps.some((app) => app === product)) return [];
  fetchMissingTags("ios", product);
  const tags = readTags(`${product}-v*`, "%(refname:strip=2)");
  return macReleases(product, tags, readMinimum(product));
}
