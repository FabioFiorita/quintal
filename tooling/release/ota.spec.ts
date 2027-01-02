import { expect, test } from "vitest";
import type { EasJson } from "./eas-profile.ts";
import { parseOtaArgs, publishUpdate, updateEnv, type Run } from "./ota.ts";

const eas: EasJson = {
  build: {
    preview: {
      channel: "preview",
      env: {
        EXPO_PUBLIC_TASTIK_INTEGRATIONS: "preview",
        EXPO_PUBLIC_TASTIK_SERVER: "https://preview.tastik.invalid",
        EXPO_PUBLIC_REVENUECAT_KEY: "test_key",
      },
    },
  },
};

const preview = parseOtaArgs(["--app", "tastik", "--channel", "preview"]);

test("refuses an unknown app, a missing channel and Android for an app that isn't there or a branch the script doesn't own", () => {
  expect(() => parseOtaArgs(["--app", "hello", "--channel", "preview"])).toThrow(
    "--app tastik or capshug or porcelain",
  );
  expect(() => parseOtaArgs(["--app", "tastik"])).toThrow("Name the channel");
  expect(() =>
    parseOtaArgs(["--app", "tastik", "--channel", "preview", "--platform", "android"]),
  ).toThrow("which alone ships there");
  expect(() =>
    parseOtaArgs(["--app", "tastik", "--channel", "preview", "--branch", "main"]),
  ).toThrow("--branch is set by this script");
  expect(() =>
    parseOtaArgs(["--app", "tastik", "--channel", "production", "--skip-fingerprint-check"]),
  ).toThrow("the check stays on");
});

test("builds the update from the profile's variables in production mode", () => {
  expect(updateEnv(preview, eas, { PATH: "/bin", NODE_ENV: "development" })).toEqual({
    env: {
      PATH: "/bin",
      NODE_ENV: "production",
      EXPO_PUBLIC_TASTIK_INTEGRATIONS: "preview",
      EXPO_PUBLIC_TASTIK_SERVER: "https://preview.tastik.invalid",
      EXPO_PUBLIC_REVENUECAT_KEY: "test_key",
    },
    problems: [],
  });
});

test("refuses a preview update that would carry a PostHog key, even one from the shell", () => {
  expect(updateEnv(preview, eas, { EXPO_PUBLIC_POSTHOG_KEY: "phc_live" }).problems).toEqual([
    expect.stringContaining("The preview profile carries EXPO_PUBLIC_POSTHOG_KEY."),
  ]);
});

const production = parseOtaArgs(["--app", "tastik", "--channel", "production"]);

test("refuses a channel that no build listens on", () => {
  expect(updateEnv(production, eas, {}).problems).toEqual([
    "apps/tastik/mobile/eas.json has no production build profile, so no build listens on that channel.",
  ]);
});

const productionEnv = {
  EXPO_PUBLIC_TASTIK_INTEGRATIONS: "posthog",
  EXPO_PUBLIC_TASTIK_SERVER: "https://tastik.invalid",
  EXPO_PUBLIC_POSTHOG_KEY: "phc_live",
  EXPO_PUBLIC_REVENUECAT_KEY: "appl_live",
};
const withProduction = (env: Record<string, string>): EasJson => ({
  build: { production: { channel: "production", env } },
});

test("refuses a production profile that sells through RevenueCat's Test Store", () => {
  const testStore = withProduction({
    ...productionEnv,
    EXPO_PUBLIC_REVENUECAT_KEY: "test_key",
    EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE: "true",
  });
  expect(updateEnv(production, testStore, {}).problems).toEqual([
    expect.stringContaining("sets EXPO_PUBLIC_REVENUECAT_KEY to a Test Store key"),
    expect.stringContaining("carries EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE"),
  ]);
  expect(
    updateEnv(production, withProduction(productionEnv), {
      EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE: "true",
    }).problems,
  ).toEqual([expect.stringContaining("carries EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE")]);
});

test("refuses a production profile without PostHog", () => {
  const { EXPO_PUBLIC_POSTHOG_KEY: _, ...withoutKey } = productionEnv;
  expect(
    updateEnv(
      production,
      withProduction({ ...withoutKey, EXPO_PUBLIC_TASTIK_INTEGRATIONS: "preview" }),
      {},
    ).problems,
  ).toEqual([
    "The production profile in apps/tastik/mobile/eas.json doesn't set EXPO_PUBLIC_POSTHOG_KEY.",
    expect.stringContaining(
      "The production profile sets EXPO_PUBLIC_TASTIK_INTEGRATIONS=preview; set it to posthog.",
    ),
  ]);
});

function recorder(builtFrom: string) {
  const calls: {
    command: string;
    args: readonly string[];
    env: Record<string, string | undefined>;
  }[] = [];
  const run: Run = (command, args, { env }) => {
    calls.push({ command, args, env });
    if (args.includes("runtimeversion:resolve"))
      return { status: 0, stdout: JSON.stringify({ runtimeVersion: "abc" }) };
    if (args.includes("build:list"))
      return {
        status: 0,
        stdout: JSON.stringify([{ runtime: null, fingerprint: { hash: builtFrom } }]),
      };
    return { status: 0, stdout: "" };
  };
  return { calls, run };
}

const mobile = new URL("../../apps/tastik/mobile/", import.meta.url);

test("publishes an iOS update to the channel when the fingerprint matches the latest build", () => {
  const { calls, run } = recorder("abc");
  const options = parseOtaArgs(["--app", "tastik", "--channel", "preview", "--message", "Fix"]);
  expect(publishUpdate(options, { mobile, eas, shell: {}, run })).toBe(0);
  expect(calls.map(({ command, args }) => [command, ...args].join(" "))).toEqual([
    "pnpm exec expo-updates runtimeversion:resolve --platform ios",
    "eas build:list --distribution internal --platform ios --status finished --limit 1 --json --non-interactive",
    "eas update --channel preview --environment preview --platform ios --non-interactive --message Fix",
  ]);
  expect(calls.at(-1)?.env.NODE_ENV).toBe("production");
});

test("publishes nothing when the fingerprint moved, unless told to skip the check", () => {
  const moved = recorder("old");
  expect(() => publishUpdate(preview, { mobile, eas, shell: {}, run: moved.run })).toThrow(
    "would reach no phone",
  );
  expect(moved.calls.some(({ args }) => args[0] === "update")).toBe(false);

  const skipped = recorder("old");
  publishUpdate(
    { ...preview, skipFingerprintCheck: true },
    { mobile, eas, shell: {}, run: skipped.run },
  );
  expect(skipped.calls.map(({ args }) => args[0])).toEqual(["update"]);
});

test("publishes to production only for a store build with the same fingerprint, and records it first", () => {
  const live = withProduction(productionEnv);
  const build = { tag: "ios/tastik/5.0.0-24", version: "5.0.0", build: 24, update: 0 };
  const publish = (...fingerprints: string[]) => {
    const { calls, run } = recorder("unused");
    const steps: string[] = [];
    const options = {
      mobile,
      eas: live,
      shell: {},
      run: (...call: Parameters<Run>) => {
        steps.push(call[1][0] ?? "");
        return run(...call);
      },
      storeBuilds: () =>
        fingerprints.map((fingerprint, update) => ({
          ...build,
          build: 24 + update,
          update,
          fingerprint,
        })),
      record: (tag: string, fingerprint: string) => steps.push(`${tag} ${fingerprint}`),
    };
    return { calls, steps, publish: () => publishUpdate(production, options) };
  };

  const moved = publish("old");
  expect(moved.publish).toThrow("ios/tastik/5.0.0-24 (old)");
  expect(moved.steps).toEqual(["exec"]);

  const same = publish("old", "abc");
  same.publish();
  expect(same.steps).toEqual(["exec", "ios/tastik/5.0.0-25-update.2 abc", "update"]);
});

test("updates Porcelain on Android from its own fingerprint, builds and tags", () => {
  const { calls, run } = recorder("unused");
  const recorded: string[] = [];
  const args = ["--app", "porcelain", "--platform", "android", "--channel", "production"];
  publishUpdate(parseOtaArgs(args), {
    mobile,
    eas: withProduction({
      EXPO_PUBLIC_PORCELAIN_INTEGRATIONS: "posthog",
      EXPO_PUBLIC_PORCELAIN_SERVER: "https://porcelain.invalid",
      EXPO_PUBLIC_POSTHOG_KEY: "phc_live",
    }),
    shell: {},
    run,
    storeBuilds: (app, platform) => [
      {
        tag: `${platform}/${app}/2.0.0-8`,
        version: "2.0.0",
        build: 8,
        update: 0,
        fingerprint: "abc",
      },
    ],
    record: (tag) => recorded.push(tag),
  });
  expect(recorded).toEqual(["android/porcelain/2.0.0-8-update.1"]);
  expect(
    calls.map(({ args: [name], args }) => [name, args[args.indexOf("--platform") + 1]]),
  ).toEqual([
    ["exec", "android"],
    ["update", "android"],
  ]);
});
