import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, inject, test } from "vitest";
import { desktopDirectory, packagedAppImage } from "../scripts/build.ts";
import { noRuntimeDependencies } from "../scripts/contents.ts";
import {
  decodePrivateKey,
  developerIdTeam,
  githubReleases,
  notarizedBuild,
  notarizeProblem,
  platformTargets,
  refuseBundledPackages,
  macUpdateProblem,
  releaseFeed,
  releasesProblem,
} from "../scripts/package.ts";
import { releaseTag } from "@tastik/contracts/releases";

interface MacConfig {
  target: { target: string; arch: string[] }[];
  identity: string | null;
  hardenedRuntime: boolean;
  gatekeeperAssess: boolean;
  entitlements: string;
  entitlementsInherit: string;
}

async function builderConfig() {
  return JSON.parse(await readFile(join(desktopDirectory, "electron-builder.json"), "utf8")) as {
    mac: MacConfig;
    publish: { provider: string; url: string };
  };
}

async function macConfig() {
  return (await builderConfig()).mac;
}

const ascKey = {
  ASC_KEY_ID: "ABC123DEFG",
  ASC_ISSUER_ID: "00000000-0000-0000-0000-000000000000",
  ASC_PRIVATE_KEY_B64: Buffer.from(
    "-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----\n",
  ).toString("base64"),
};

test("packages the desktop app at Tastik's shared app version", async () => {
  const manifest = JSON.parse(
    await readFile(join(inject("desktopApp"), "package.json"), "utf8"),
  ) as { version: string };
  expect(manifest.version).toBe(appVersion.version);
  expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
});

test("names the packaged AppImage after the shared app version", () => {
  expect(packagedAppImage).toBe(
    join(desktopDirectory, `dist/packages/Tastik-${appVersion.version}.AppImage`),
  );
});

test("packages the Mac app as one DMG and one ZIP, for Apple silicon only", async () => {
  const { target } = await macConfig();
  expect(target).toEqual([
    { target: "dmg", arch: ["arm64"] },
    { target: "zip", arch: ["arm64"] },
  ]);
});

test("builds the Mac ZIP on Linux, where a DMG can't be made, and both on a Mac", () => {
  expect(platformTargets({}, "linux")).toEqual(["--linux"]);
  expect(platformTargets({ mac: true }, "linux")).toEqual(["--mac", "zip:arm64"]);
  expect(platformTargets({ mac: true }, "darwin")).toEqual(["--mac"]);
  expect(platformTargets({ notarize: true }, "darwin")).toEqual(["--mac"]);
  expect(platformTargets({ linux: true, mac: true }, "darwin")).toEqual(["--linux", "--mac"]);
});

test("gives the desktop package no runtime dependencies for electron-builder to pack", async () => {
  const manifest = JSON.parse(await readFile(join(desktopDirectory, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
  };
  expect(manifest.dependencies ?? {}, noRuntimeDependencies).toEqual({});
});

function asar(entries: readonly string[]) {
  const header = Buffer.from(
    JSON.stringify({ files: Object.fromEntries(entries.map((name) => [name, { files: {} }])) }),
  );
  const sizes = Buffer.alloc(16);
  sizes.writeUInt32LE(4, 0);
  sizes.writeUInt32LE(header.length + 8, 4);
  sizes.writeUInt32LE(header.length + 4, 8);
  sizes.writeUInt32LE(header.length, 12);
  return Buffer.concat([sizes, header]);
}

async function packaged(apps: Record<string, readonly string[]>, unpacked: string[] = []) {
  const packages = await mkdtemp(join(tmpdir(), "tastik-packages-"));
  for (const [path, entries] of Object.entries(apps)) {
    await mkdir(dirname(join(packages, path)), { recursive: true });
    await writeFile(join(packages, path), asar(entries));
  }
  for (const path of unpacked) await mkdir(join(packages, path), { recursive: true });
  return packages;
}

const linuxApp = "linux-unpacked/resources/app.asar";
const macApp = "mac-arm64/Tastik.app/Contents/Resources/app.asar";
const appFiles = ["main.mjs", "preload.cjs", "renderer", "package.json"];

test("accepts packaged apps that carry only Tastik's own files", async () => {
  const packages = await packaged({ [linuxApp]: appFiles, [macApp]: appFiles });
  await expect(refuseBundledPackages(packages, ["--linux", "--mac"])).resolves.toBeUndefined();
  await rm(packages, { recursive: true });
});

test("refuses a packaged app that carries node_modules, saying why and what to do", async () => {
  const packages = await packaged({
    [linuxApp]: appFiles,
    [macApp]: [...appFiles, "node_modules"],
  });
  await expect(refuseBundledPackages(packages, ["--linux"])).resolves.toBeUndefined();
  await expect(refuseBundledPackages(packages, ["--linux", "--mac"])).rejects.toThrow(
    `${join(packages, macApp)} carries node_modules. ${noRuntimeDependencies}`,
  );
  await rm(packages, { recursive: true });
});

test("refuses a packaged app with files unpacked beside it", async () => {
  const packages = await packaged({ [linuxApp]: appFiles }, [`${linuxApp}.unpacked`]);
  await expect(refuseBundledPackages(packages, ["--linux"])).rejects.toThrow(
    "app.asar carries an app.asar.unpacked folder.",
  );
  await rm(packages, { recursive: true });
});

test("packages unsigned unless --notarize names the Developer ID", async () => {
  expect((await macConfig()).identity).toBeNull();
});

test("signs with the hardened runtime and the entitlements Electron needs", async () => {
  const mac = await macConfig();
  expect(mac).toMatchObject({
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: "build/entitlements.mac.plist",
    entitlementsInherit: "build/entitlements.mac.plist",
  });
  const plist = await readFile(join(desktopDirectory, mac.entitlements), "utf8");
  const granted = [...plist.matchAll(/<key>([^<]+)<\/key>\s*<true\/>/g)].map(([, key]) => key);
  expect(granted).toEqual([
    "com.apple.security.cs.allow-jit",
    "com.apple.security.cs.allow-unsigned-executable-memory",
    "com.apple.security.cs.disable-library-validation",
  ]);
});

test("refuses --notarize away from a Mac", () => {
  expect(notarizeProblem(ascKey, "linux")).toMatch(/runs only on macOS/);
});

test("refuses --notarize without the App Store Connect API key, naming what is missing", () => {
  expect(notarizeProblem({ ASC_KEY_ID: ascKey.ASC_KEY_ID }, "darwin")).toMatch(
    /ASC_ISSUER_ID, ASC_PRIVATE_KEY_B64 is not set/,
  );
  expect(notarizeProblem(ascKey, "darwin")).toBeUndefined();
});

test("refuses an App Store Connect key that isn't a base64 .p8 file", () => {
  expect(decodePrivateKey(ascKey.ASC_PRIVATE_KEY_B64)).toContain("BEGIN PRIVATE KEY");
  expect(() => decodePrivateKey("bm90IGEga2V5")).toThrow(/not a base64-encoded/);
});

test("signs with the Developer ID, fails instead of shipping unsigned, and notarizes with the API key", () => {
  const build = notarizedBuild(
    { ...ascKey, APPLE_ID: "someone@example.com", APPLE_APP_SPECIFIC_PASSWORD: "x" },
    "/keys/AuthKey.p8",
  );
  expect(build.args).toEqual([
    `--config.mac.identity=${developerIdTeam}`,
    "--config.forceCodeSigning=true",
  ]);
  expect(build.env).toMatchObject({
    APPLE_API_KEY: "/keys/AuthKey.p8",
    APPLE_API_KEY_ID: ascKey.ASC_KEY_ID,
    APPLE_API_ISSUER: ascKey.ASC_ISSUER_ID,
  });
  expect(build.env).not.toHaveProperty("APPLE_ID");
  expect(build.env).not.toHaveProperty("APPLE_APP_SPECIFIC_PASSWORD");
});

test("writes update files that point each version at its own Tastik release", async () => {
  expect((await builderConfig()).publish).toEqual({
    provider: "generic",
    url: `https://github.com/FabioFiorita/quintal/releases/download/${releaseTag("${version}")}`,
  });
});

test("updates production Mac builds from GitHub, and Linux only from a named test list", () => {
  expect(releaseFeed("production", undefined)).toEqual({
    list: githubReleases,
    platforms: ["darwin"],
  });
  expect(githubReleases).toBe(
    "https://api.github.com/repos/FabioFiorita/quintal/releases?per_page=100",
  );
  expect(releaseFeed("development", undefined)).toBeNull();
  expect(releaseFeed("development", "http://127.0.0.1:4000/releases")).toEqual({
    list: "http://127.0.0.1:4000/releases",
    platforms: ["darwin", "linux"],
  });
});

test("refuses a test release list in a production or notarized build", () => {
  const releases = "http://127.0.0.1:4000/releases";
  expect(releasesProblem({ server: "development", releases })).toBeUndefined();
  expect(releasesProblem({ server: "production" })).toBeUndefined();
  expect(releasesProblem({ server: "production", releases })).toMatch(
    /would never update\. Package production and notarized builds without --releases\./,
  );
  expect(releasesProblem({ server: "development", notarize: true, releases })).toBeDefined();
});

async function macPackages(files: Record<string, string>) {
  const packages = await mkdtemp(join(tmpdir(), "tastik-mac-packages-"));
  for (const [name, text] of Object.entries(files)) await writeFile(join(packages, name), text);
  return packages;
}

const latestMac = (...zips: string[]) =>
  [
    `version: ${appVersion.version}`,
    "files:",
    ...zips.flatMap((zip) => [`  - url: ${zip}`, "    size: 1"]),
  ].join("\n");

test("refuses a Mac package whose update file is missing or doesn't name its one Apple silicon ZIP", async () => {
  const zip = "Tastik-5.0.0-arm64-mac.zip";
  const dmg = "Tastik-5.0.0-arm64.dmg";
  const cases: [Record<string, string>, RegExp | undefined][] = [
    [{ "latest-mac.yml": latestMac(zip), [zip]: "" }, undefined],
    [{ "latest-mac.yml": latestMac(zip, dmg), [zip]: "", [dmg]: "" }, undefined],
    [
      { "latest-mac.yml": latestMac(zip, dmg), [zip]: "" },
      /names Tastik-5\.0\.0-arm64\.dmg, which isn't in/,
    ],
    [{ [zip]: "" }, /latest-mac\.yml is missing\. .* tells everyone they have the latest version/],
    [{ "latest-mac.yml": latestMac("Tastik-5.0.0-mac.zip") }, /names Tastik-5\.0\.0-mac\.zip\./],
    [
      { "latest-mac.yml": latestMac(zip, "Tastik-5.0.0-mac.zip"), [zip]: "" },
      /exactly one Apple silicon ZIP/,
    ],
    [{ "latest-mac.yml": latestMac() }, /and names none\./],
    [{ "latest-mac.yml": latestMac(zip) }, /names Tastik-5\.0\.0-arm64-mac\.zip, which isn't in/],
  ];
  for (const [files, problem] of cases) {
    const packages = await macPackages(files);
    const found = await macUpdateProblem(packages);
    if (problem === undefined) expect(found).toBeUndefined();
    else expect(found).toMatch(problem);
    await rm(packages, { recursive: true });
  }
});

test("a beta needs its own Mac channel with the tagged version", async () => {
  const version = `${appVersion.version}-beta.2`;
  const archive = `Tastik-${version}-arm64-mac.zip`;
  const packages = await macPackages({
    "beta-mac.yml": latestMac(archive).replace(
      `version: ${appVersion.version}`,
      `version: ${version}`,
    ),
    [archive]: "",
  });
  try {
    expect(await macUpdateProblem(packages, version)).toBeUndefined();
    expect(await macUpdateProblem(packages, `${appVersion.version}-beta.3`)).toContain(
      "must describe",
    );
    expect(await macUpdateProblem(packages)).toContain("latest-mac.yml is missing");
  } finally {
    await rm(packages, { recursive: true });
  }
});
