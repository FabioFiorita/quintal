import { expect, test } from "vitest";
import { appleAppIds } from "./apple-app-ids.ts";
import { missingFromAppIdProblems, parseBuildArgs, startBuild, type Run } from "./build.ts";
import type { EasJson } from "./eas-profile.ts";

const eas: EasJson = { build: { preview: { channel: "preview" } } };
const mobile = new URL("../../apps/tastik/mobile/", import.meta.url);

function recorder() {
  const calls: { command: string; args: readonly string[]; env: Record<string, unknown> }[] = [];
  const run: Run = (command, args, { env }) => {
    calls.push({ command, args, env });
    return { status: 0 };
  };
  return { calls, run };
}

test("keeps its own flags and hands the rest to EAS Build", () => {
  expect(
    parseBuildArgs(["--app=capshug", "--profile", "preview", "--non-interactive", "--no-wait"]),
  ).toEqual({ app: "capshug", profile: "preview", easArgs: ["--non-interactive", "--no-wait"] });
});

test("refuses an unknown app, a missing profile, a second profile and a platform", () => {
  expect(() => parseBuildArgs(["--app", "hello", "--profile", "preview"])).toThrow(
    "Name the app with --app tastik or capshug",
  );
  expect(() => parseBuildArgs(["--app", "tastik"])).toThrow("Name the build profile");
  expect(() =>
    parseBuildArgs(["--app", "tastik", "--profile", "preview", "--profile", "production"]),
  ).toThrow("--profile is set by this script");
  expect(() =>
    parseBuildArgs(["--app", "tastik", "--profile", "preview", "--platform", "android"]),
  ).toThrow("--platform is set by this script");
  expect(() => parseBuildArgs(["--app", "tastik", "--profile", "preview", "-e", "x"])).toThrow(
    "-e is set by this script",
  );
});

test("starts an iOS build with capability sync off, whatever the shell says", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "tastik", "--profile", "preview", "--no-wait"]);
  expect(
    startBuild(options, {
      mobile,
      eas,
      shell: { EXPO_NO_CAPABILITY_SYNC: "0", EXPO_TOKEN: "token" },
      entitlementMismatches: () => [],
      run,
    }),
  ).toBe(0);
  expect(calls).toEqual([
    {
      command: "eas",
      args: ["build", "--platform", "ios", "--profile", "preview", "--no-wait"],
      env: { EXPO_NO_CAPABILITY_SYNC: "1", EXPO_TOKEN: "token" },
    },
  ]);
});

test("starts no build when the entitlements differ from the App ID's list, and says why", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "tastik", "--profile", "preview"]);
  expect(() =>
    startBuild(options, {
      mobile,
      eas,
      shell: {},
      entitlementMismatches: () => ["The preview iOS build of tastik declares something new."],
      run,
    }),
  ).toThrow(/declares something new\.\niOS builds run with EAS capability sync off/);
  expect(() =>
    startBuild(
      { ...options, profile: "staging" },
      { mobile, eas, shell: {}, entitlementMismatches: () => [], run },
    ),
  ).toThrow("has no staging build profile");
  expect(calls).toEqual([]);
});

test("starts no build while the App ID lacks a capability the build declares", () => {
  const appId = {
    ...appleAppIds.capshug,
    missingFromAppId: [
      { capability: "Sign in with Apple", entitlement: "com.apple.developer.applesignin" },
    ],
  };
  expect(missingFromAppIdProblems(appId)).toEqual([
    "The builds declare com.apple.developer.applesignin, but the com.fabiofiorita.meuMedicamento App ID doesn't hold Sign in with Apple yet. Ask the owner to enable it in the Apple Developer portal, then remove it from missingFromAppId.",
  ]);
  expect(missingFromAppIdProblems({ ...appId, missingFromAppId: [] })).toEqual([]);
});
