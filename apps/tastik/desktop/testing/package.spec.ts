import { readFile } from "node:fs/promises";
import { join } from "node:path";
import appVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { expect, inject, test } from "vitest";
import { desktopDirectory } from "../scripts/build.ts";
import {
  decodePrivateKey,
  developerIdTeam,
  notarizedBuild,
  notarizeProblem,
  platformTargets,
} from "../scripts/package.ts";

interface MacConfig {
  target: { target: string; arch: string[] }[];
  identity: string | null;
  hardenedRuntime: boolean;
  gatekeeperAssess: boolean;
  entitlements: string;
  entitlementsInherit: string;
}

async function macConfig() {
  const config = JSON.parse(
    await readFile(join(desktopDirectory, "electron-builder.json"), "utf8"),
  ) as { mac: MacConfig };
  return config.mac;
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

test("packages the Mac app as a DMG and a ZIP for Apple silicon and Intel", async () => {
  const { target } = await macConfig();
  expect(target).toEqual([
    { target: "dmg", arch: ["arm64", "x64"] },
    { target: "zip", arch: ["arm64", "x64"] },
  ]);
});

test("builds the Mac ZIPs on Linux, where a DMG can't be made, and both on a Mac", () => {
  expect(platformTargets({}, "linux")).toEqual(["--linux"]);
  expect(platformTargets({ mac: true }, "linux")).toEqual(["--mac", "zip:arm64", "zip:x64"]);
  expect(platformTargets({ mac: true }, "darwin")).toEqual(["--mac"]);
  expect(platformTargets({ notarize: true }, "darwin")).toEqual(["--mac"]);
  expect(platformTargets({ linux: true, mac: true }, "darwin")).toEqual(["--linux", "--mac"]);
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
