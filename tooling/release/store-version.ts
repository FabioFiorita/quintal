import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import semver from "semver";
import { appleAppIdFor } from "./apple-app-ids.ts";
import { products, type Product } from "./products.ts";

/**
 * Apple takes no new build of a version once it is approved, and a version that isn't out yet keeps
 * its number however many builds it needs, a rejection included. So the number to build follows the
 * version's state in App Store Connect, never our own count.
 */
export interface StoreVersion {
  readonly version: string;
  readonly state: string;
}

/** The states in which Apple still takes another build of the same version. */
const open = [
  "PREPARE_FOR_SUBMISSION",
  "READY_FOR_REVIEW",
  "WAITING_FOR_REVIEW",
  "IN_REVIEW",
  "REJECTED",
  "METADATA_REJECTED",
  "DEVELOPER_REJECTED",
  "INVALID_BINARY",
];

const live = ["READY_FOR_DISTRIBUTION", "READY_FOR_SALE"];

/** App Store Connect also takes versions of two numbers, such as 3.0. */
const parsed = (version: string) =>
  semver.coerce(version, { rtl: false }) ?? new semver.SemVer("0.0.0");

export type NextBuild =
  | { readonly kind: "same" }
  | { readonly kind: "bump"; readonly version: string; readonly live: string }
  | { readonly kind: "stop"; readonly state: string };

export function nextBuild(version: string, store: readonly StoreVersion[]): NextBuild {
  const newest = store
    .filter(({ state }) => live.includes(state))
    .map((released) => released.version)
    .sort((left, right) => semver.compare(parsed(right), parsed(left)))[0];
  if (newest !== undefined && semver.lte(parsed(version), parsed(newest))) {
    const next = parsed(newest).inc("patch").version;
    const waiting = store.find((other) => semver.eq(parsed(other.version), next));
    if (waiting && !open.includes(waiting.state)) return { kind: "stop", state: waiting.state };
    return { kind: "bump", version: next, live: newest };
  }
  const ours = store.find((other) => semver.eq(parsed(other.version), parsed(version)));
  if (ours && !open.includes(ours.state)) return { kind: "stop", state: ours.state };
  return { kind: "same" };
}

const versionFile = (product: Product) =>
  new URL(`../../apps/${product}/contracts/src/app-version.json`, import.meta.url);

function readVersion(product: Product) {
  return JSON.parse(readFileSync(versionFile(product), "utf8")) as {
    version: string;
    minimum: string;
  };
}

function storeVersions(product: Product): StoreVersion[] {
  const app = appleAppIdFor(product, "production").bundleIdentifier;
  const answer = JSON.parse(
    execFileSync(
      "asc",
      ["versions", "list", "--app", app, "--platform", "IOS", "--paginate", "--output", "json"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
    ),
  ) as {
    data: {
      attributes: { versionString: string; appVersionState?: string; appStoreState?: string };
    }[];
  };
  if (!answer.data.length) throw new Error(`App Store Connect lists no iOS version of ${product}.`);
  return answer.data.map(({ attributes }) => ({
    version: attributes.versionString,
    state: attributes.appVersionState ?? attributes.appStoreState ?? "unknown",
  }));
}

export function storeVersionProblems(
  product: Product,
  version = readVersion(product).version,
  store = storeVersions(product),
): string[] {
  const next = nextBuild(version, store);
  if (next.kind === "same") return [];
  if (next.kind === "stop") return [stopped(product, next.state)];
  return [
    `${product} ${next.live} is on the App Store, so Apple refuses another build of ${version}. Run \`secret appstore -- node tooling/release/store-version.ts --app ${product}\`, which sets ${next.version}, merge it and start again.`,
  ];
}

const stopped = (product: Product, state: string) =>
  `App Store Connect has the next version of ${product} in state ${state}, in which Apple may refuse a build of it and of any later version. Ask the owner whether to release it first.`;

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: { app: { type: "string" } } });
    const product = products.find((name) => name === values.app);
    if (!product) throw new Error(`Name the app with --app ${products.join(" or ")}.`);
    const current = readVersion(product);
    const next = nextBuild(current.version, storeVersions(product));
    if (next.kind === "stop") throw new Error(stopped(product, next.state));
    if (next.kind === "same") {
      console.log(`${product} ${current.version} still takes builds, so its version stays.`);
    } else {
      const file = versionFile(product);
      const text = readFileSync(file, "utf8");
      writeFileSync(
        file,
        text.replace(`"version": "${current.version}"`, `"version": "${next.version}"`),
      );
      console.log(`${product} goes from ${current.version} to ${next.version}.`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
