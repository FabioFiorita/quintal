import { readFileSync } from "node:fs";
import { join } from "node:path";
import { satisfies } from "semver";
import { expect, test } from "vitest";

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

const root = join(import.meta.dirname, "../../..");
const eas = JSON.parse(readFileSync(join(import.meta.dirname, "eas.json"), "utf8")) as {
  build: Record<string, { node?: string; env?: Record<string, string> }>;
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

test.each(
  Object.entries(eas.build).filter(
    ([, profile]) =>
      profile.env?.["EXPO_PUBLIC_TASTIK_SERVER"] === "https://dev.tastik.fabiofiorita.com",
  ),
)("the %s profile builds for the development server and sends nothing to PostHog", (_, profile) => {
  expect(
    profile.env,
    'Builds that talk to the development server keep analytics and error reports on the device. Set "EXPO_PUBLIC_TASTIK_INTEGRATIONS": "development" and leave out EXPO_PUBLIC_POSTHOG_KEY; to test PostHog, build for production on purpose and delete the test events afterwards.',
  ).toMatchObject({ EXPO_PUBLIC_TASTIK_INTEGRATIONS: "development" });
  expect(profile.env).not.toHaveProperty("EXPO_PUBLIC_POSTHOG_KEY");
});

test("reads engines from the lockfile and skips packages no EAS machine installs", () => {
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

  '@img/sharp-darwin-arm64@0.35.6':
    resolution: {integrity: sha512-d}
    engines: {node: ^18.17.0 || ^20.3.0 || >=21.0.0}
    cpu: [arm64]
    os: [darwin]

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
    { name: "@img/sharp-darwin-arm64@0.35.6", range: "^18.17.0 || ^20.3.0 || >=21.0.0" },
    { name: "expo@58.1.0", range: ">= 20.19.0" },
  ]);
  expect(refusedEngines("24.11.1", found)).toEqual([
    "@inquirer/confirm@6.4.0 needs Node ^22.22.2 || ^24.15.0 || >=26.0.0",
  ]);
  expect(refusedEngines("24.22.3", found)).toEqual([]);
});
