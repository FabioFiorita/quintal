import { expect, test } from "vitest";
import { parseBuildArgs, startBuild, type Run } from "./build.ts";
import type { EasJson } from "./eas-profile.ts";

const eas: EasJson = { build: { development: { channel: "development" } } };
const mobile = new URL("../../apps/tastik/mobile/", import.meta.url);

function recorder() {
  const calls: { command: string; args: readonly string[]; env: Record<string, unknown> }[] = [];
  const run: Run = (command, args, { env }) => {
    calls.push({ command, args, env });
    return { status: 0 };
  };
  return { calls, run };
}

test("refuses an unknown app, a missing profile, a second profile and a platform", () => {
  expect(() => parseBuildArgs(["--app", "hello", "--profile", "development"])).toThrow(
    "Name the app with --app tastik or capshug or porcelain",
  );
  expect(() => parseBuildArgs(["--app", "tastik"])).toThrow("Name the build profile");
  expect(() =>
    parseBuildArgs(["--app", "tastik", "--profile", "development", "--profile", "production"]),
  ).toThrow("--profile is set by this script");
  expect(() =>
    parseBuildArgs(["--app", "tastik", "--profile", "development", "--platform", "android"]),
  ).toThrow("--platform is set by this script");
  expect(() => parseBuildArgs(["--app", "tastik", "--profile", "development", "-e", "x"])).toThrow(
    "-e is set by this script",
  );
});

test("starts an iOS build with capability sync off, whatever the shell says", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "tastik", "--profile", "development", "--no-wait"]);
  expect(
    startBuild(options, {
      mobile,
      eas,
      shell: { EXPO_NO_CAPABILITY_SYNC: "0", EXPO_TOKEN: "token" },
      entitlementMismatches: () => [],
      updateProblems: () => [],
      run,
    }),
  ).toBe(0);
  expect(calls).toEqual([
    {
      command: "eas",
      args: ["build", "--platform", "ios", "--profile", "development", "--no-wait"],
      env: { EXPO_NO_CAPABILITY_SYNC: "1", EXPO_TOKEN: "token" },
    },
  ]);
});

test("starts no build when the entitlements differ from the App ID's list, and says why", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "tastik", "--profile", "development"]);
  expect(() =>
    startBuild(options, {
      mobile,
      eas,
      shell: {},
      entitlementMismatches: () => ["The development iOS build of tastik declares something new."],
      updateProblems: () => [],
      run,
    }),
  ).toThrow(
    /declares something new\.\niOS builds and credentials run with EAS capability sync off/,
  );
  expect(() =>
    startBuild(
      { ...options, profile: "staging" },
      { mobile, eas, shell: {}, entitlementMismatches: () => [], updateProblems: () => [], run },
    ),
  ).toThrow("has no staging build profile");
  expect(calls).toEqual([]);
});

test("starts no build that would stop being an update of the live app", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "capshug", "--profile", "development"]);
  expect(() =>
    startBuild(options, {
      mobile,
      eas,
      shell: {},
      entitlementMismatches: () => [],
      updateProblems: () => ["apps/capshug/mobile/app.config.ts targets iOS 26.0."],
      run,
    }),
  ).toThrow("targets iOS 26.0");
  expect(calls).toEqual([]);
});

test("starts no store build of a version that is already on the App Store", () => {
  const { calls, run } = recorder();
  const options = parseBuildArgs(["--app", "tastik", "--profile", "production", "--local"]);
  expect(() =>
    startBuild(options, {
      mobile,
      eas: { build: { production: { channel: "production" } } },
      shell: {},
      entitlementMismatches: () => [],
      updateProblems: () => [],
      storeProblems: () => ["tastik 5.0.0 is on the App Store."],
      run,
    }),
  ).toThrow("is on the App Store");
  expect(calls).toEqual([]);
});
