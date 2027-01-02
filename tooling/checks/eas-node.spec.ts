import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { satisfies } from "semver";
import { expect, test } from "vitest";
import { readEasJson } from "../release/eas-profile.ts";
import { products } from "../release/products.ts";

interface Engine {
  readonly name: string;
  readonly range: string;
}

const easMachines = { os: ["darwin", "linux"], cpu: ["arm64", "x64"] };

function platformList(entry: string, field: "os" | "cpu"): string[] | undefined {
  const list = new RegExp(`\\n {4}${field}: \\[([^\\]]*)\\]`).exec(entry)?.[1];
  return list?.split(",").map((value) => value.trim().replace(/^'|'$/g, ""));
}

function installsOn(list: string[] | undefined, machines: readonly string[]): boolean {
  if (!list) return true;
  return machines.some((machine) =>
    list.some((value) => value.startsWith("!"))
      ? !list.includes(`!${machine}`)
      : list.includes(machine),
  );
}

function enginesFromLockfile(lockfile: string): Engine[] {
  return [...lockfile.matchAll(/\npackages:\n([\s\S]*?)(?=\n\S|$)/g)]
    .flatMap((section) => section[1]!.split(/\n(?=  \S)/))
    .filter(
      (entry) =>
        installsOn(platformList(entry, "os"), easMachines.os) &&
        installsOn(platformList(entry, "cpu"), easMachines.cpu),
    )
    .flatMap((entry) => {
      const name = /^ {2}'?([^':]+)'?:/m.exec(entry)?.[1];
      const range = /\n {4}engines: \{[^}]*?node: '?([^',}]+)'?/.exec(entry)?.[1];
      return name && range ? [{ name, range: range.trim() }] : [];
    });
}

function refusedEngines(node: string, engines: readonly Engine[]): string[] {
  return engines
    .filter(({ range }) => !satisfies(node, range))
    .map(({ name, range }) => `${name} needs Node ${range}`);
}

const root = join(import.meta.dirname, "../..");
const engines = enginesFromLockfile(readFileSync(join(root, "pnpm-lock.yaml"), "utf8"));
const profiles = products.flatMap((app) =>
  Object.entries(readEasJson(pathToFileURL(join(root, "apps", app, "mobile/"))).build).map(
    ([profile, { node }]) => ({ app, profile, node }),
  ),
);

test.each(profiles)(
  "EAS builds $app's $profile profile on a Node version every installed dependency accepts",
  ({ app, node }) => {
    expect(node, "Pin the Node version EAS builds with in eas.json.").toBeDefined();
    expect(
      refusedEngines(node!, engines),
      `pnpm refuses to install on EAS when a dependency's engines exclude eas.json's Node (engineStrict is on). Raise "node" in apps/${app}/mobile/eas.json to a release every listed package accepts.`,
    ).toEqual([]);
  },
);
