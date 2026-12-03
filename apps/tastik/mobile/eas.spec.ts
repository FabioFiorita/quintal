import { readFileSync } from "node:fs";
import { join } from "node:path";
import { satisfies } from "semver";
import { expect, test } from "vitest";

interface Engine {
  readonly name: string;
  readonly range: string;
}

function enginesFromLockfile(lockfile: string): Engine[] {
  return [...lockfile.matchAll(/\npackages:\n([\s\S]*?)(?=\n\S|$)/g)]
    .flatMap((section) => section[1]!.split(/\n(?=  \S)/))
    .filter((entry) => !/\n {4}(os|cpu|libc):/.test(entry))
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

const root = join(import.meta.dirname, "../../..");
const eas = JSON.parse(readFileSync(join(import.meta.dirname, "eas.json"), "utf8")) as {
  build: Record<string, { node?: string }>;
};
const engines = enginesFromLockfile(readFileSync(join(root, "pnpm-lock.yaml"), "utf8"));

test.each(Object.entries(eas.build))(
  "EAS builds the %s profile on a Node version every installed dependency accepts",
  (_, profile) => {
    expect(profile.node, "Pin the Node version EAS builds with in eas.json.").toBeDefined();
    expect(
      refusedEngines(profile.node!, engines),
      `pnpm refuses to install on EAS when a dependency's engines exclude eas.json's Node (engineStrict is on). Raise "node" in apps/tastik/mobile/eas.json to a release every listed package accepts.`,
    ).toEqual([]);
  },
);

test("reads engines from the lockfile and skips packages for another platform", () => {
  const lockfile = `---
lockfileVersion: '9.0'

packages:

  pnpm@12.24.0:
    resolution: {integrity: sha512-z}
    engines: {node: '>=22'}

snapshots:

  pnpm@12.24.0: {}

---
lockfileVersion: '9.0'

packages:

  '@inquirer/confirm@6.4.0':
    resolution: {integrity: sha512-a}
    engines: {node: ^22.22.2 || ^24.15.0 || >=26.0.0}

  '@img/sharp-win32-ia32@0.35.6':
    resolution: {integrity: sha512-b}
    engines: {node: ^20.9.0}
    cpu: [ia32]
    os: [win32]

  expo@58.1.0:
    resolution: {integrity: sha512-c}
    engines: {node: '>= 20.19.0'}

snapshots:

  expo@58.1.0:
    dependencies: {}
`;
  const found = enginesFromLockfile(lockfile);
  expect(found).toEqual([
    { name: "pnpm@12.24.0", range: ">=22" },
    { name: "@inquirer/confirm@6.4.0", range: "^22.22.2 || ^24.15.0 || >=26.0.0" },
    { name: "expo@58.1.0", range: ">= 20.19.0" },
  ]);
  expect(refusedEngines("24.11.1", found)).toEqual([
    "@inquirer/confirm@6.4.0 needs Node ^22.22.2 || ^24.15.0 || >=26.0.0",
  ]);
  expect(refusedEngines("24.22.3", found)).toEqual([]);
});
