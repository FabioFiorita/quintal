import { expect, test } from "vitest";
import { readEasJson, type EasJson } from "./eas-profile.ts";
import { fingerprintProblem, parseOtaArgs, publishUpdate, updateEnv, type Run } from "./ota.ts";

const eas: EasJson = {
  build: {
    preview: {
      channel: "preview",
      env: {
        EXPO_PUBLIC_TASTIK_INTEGRATIONS: "development",
        EXPO_PUBLIC_TASTIK_SERVER: "https://dev.tastik.invalid",
        EXPO_PUBLIC_REVENUECAT_KEY: "test_key",
      },
    },
  },
};

const preview = parseOtaArgs(["--app", "tastik", "--channel", "preview"]);

test("keeps its own flags and hands the rest, such as the message, to eas update", () => {
  expect(
    parseOtaArgs([
      "--app=capshug",
      "--channel",
      "preview",
      "--skip-fingerprint-check",
      "--message",
      "Fix the list",
    ]),
  ).toEqual({
    app: "capshug",
    channel: "preview",
    skipFingerprintCheck: true,
    ownerApprovedProduction: false,
    easArgs: ["--message", "Fix the list"],
  });
});

test("refuses an unknown app, a missing channel and a platform or branch the script doesn't own", () => {
  expect(() => parseOtaArgs(["--app", "hello", "--channel", "preview"])).toThrow(
    "--app tastik or capshug",
  );
  expect(() => parseOtaArgs(["--app", "tastik"])).toThrow("Name the channel");
  expect(() =>
    parseOtaArgs(["--app", "tastik", "--channel", "preview", "--platform", "android"]),
  ).toThrow("--platform is set by this script");
  expect(() =>
    parseOtaArgs(["--app", "tastik", "--channel", "preview", "--branch", "main"]),
  ).toThrow("--branch is set by this script");
});

test("builds the update from the profile's variables in production mode", () => {
  expect(updateEnv(preview, eas, { PATH: "/bin", NODE_ENV: "development" })).toEqual({
    env: {
      PATH: "/bin",
      NODE_ENV: "production",
      EXPO_PUBLIC_TASTIK_INTEGRATIONS: "development",
      EXPO_PUBLIC_TASTIK_SERVER: "https://dev.tastik.invalid",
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

test("refuses a preview profile without the development integrations or the server", () => {
  const broken: EasJson = {
    build: {
      preview: {
        channel: "preview",
        env: { EXPO_PUBLIC_TASTIK_INTEGRATIONS: "posthog", EXPO_PUBLIC_REVENUECAT_KEY: "test_key" },
      },
    },
  };
  expect(updateEnv(preview, broken, {}).problems).toEqual([
    "The preview profile in apps/tastik/mobile/eas.json doesn't set EXPO_PUBLIC_TASTIK_SERVER.",
    expect.stringContaining(
      "The preview profile sets EXPO_PUBLIC_TASTIK_INTEGRATIONS=posthog; set it to development.",
    ),
  ]);
});

test("refuses the production channel unless the owner approved this update", () => {
  const production = parseOtaArgs(["--app", "tastik", "--channel", "production"]);
  expect(updateEnv(production, eas, {}).problems).toEqual([
    expect.stringContaining("it needs the owner's approval"),
  ]);
  expect(updateEnv({ ...production, ownerApprovedProduction: true }, eas, {}).problems).toEqual([
    "apps/tastik/mobile/eas.json has no production build profile, so no build listens on that channel.",
  ]);
});

const production = {
  ...parseOtaArgs(["--app", "tastik", "--channel", "production"]),
  ownerApprovedProduction: true,
};
const productionEnv = {
  EXPO_PUBLIC_TASTIK_INTEGRATIONS: "posthog",
  EXPO_PUBLIC_TASTIK_SERVER: "https://tastik.invalid",
  EXPO_PUBLIC_POSTHOG_KEY: "phc_live",
  EXPO_PUBLIC_REVENUECAT_KEY: "appl_live",
};
const withProduction = (env: Record<string, string>): EasJson => ({
  build: { production: { channel: "production", env } },
});

test("passes a production profile with PostHog and RevenueCat's app key", () => {
  expect(updateEnv(production, withProduction(productionEnv), {}).problems).toEqual([]);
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
      withProduction({ ...withoutKey, EXPO_PUBLIC_TASTIK_INTEGRATIONS: "development" }),
      {},
    ).problems,
  ).toEqual([
    "The production profile in apps/tastik/mobile/eas.json doesn't set EXPO_PUBLIC_POSTHOG_KEY.",
    expect.stringContaining(
      "The production profile sets EXPO_PUBLIC_TASTIK_INTEGRATIONS=development; set it to posthog.",
    ),
  ]);
});

test("names a fingerprint that no build on the channel was made from", () => {
  expect(fingerprintProblem(preview, "abc", [{ runtime: { version: "abc" } }])).toBeUndefined();
  expect(fingerprintProblem(preview, "abc", [{ runtime: { version: "old" } }])).toContain(
    "the latest iOS build on the preview channel was made from old",
  );
  expect(fingerprintProblem(preview, "abc", [])).toContain(
    "No finished iOS build listens on the preview channel.",
  );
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
      return { status: 0, stdout: JSON.stringify([{ runtime: { version: builtFrom } }]) };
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
    "eas build:list --channel preview --platform ios --status finished --limit 1 --json --non-interactive",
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

test("both phone apps' preview and production profiles pass", () => {
  for (const app of ["tastik", "capshug"] as const) {
    const real = readEasJson(new URL(`../../apps/${app}/mobile/`, import.meta.url));
    const preview = parseOtaArgs(["--app", app, "--channel", "preview"]);
    expect(updateEnv(preview, real, {}).problems).toEqual([]);
    const production = parseOtaArgs([
      "--app",
      app,
      "--channel",
      "production",
      "--owner-approved-production",
    ]);
    expect(updateEnv(production, real, {}).problems).toEqual([]);
  }
});

const artifact = [
  "--local-ipa",
  "release.ipa",
  "--build-number",
  "17",
  "--ipa-sha256",
  "a".repeat(64),
];
test("keeps local proof out of EAS and refuses incomplete or unchecked proof", () => {
  const parse = (...args: string[]) =>
    parseOtaArgs([
      "--app",
      "capshug",
      "--channel",
      "production",
      "--owner-approved-production",
      ...args,
    ]);
  expect(parse(...artifact).easArgs).toEqual([]);
  expect(() => parse(...artifact.slice(0, 4))).toThrow("ipa-sha256");
  expect(() => parse(...artifact, "--skip-fingerprint-check")).toThrow("skip");
  expect(() => parse(...artifact, "--input-dir", "other")).toThrow("message");
});

test("a file that differs from the upload cannot publish or fall back to a cloud build", () => {
  const options = parseOtaArgs([
    "--app",
    "capshug",
    "--channel",
    "production",
    "--owner-approved-production",
    ...artifact,
  ]);
  const app = new URL("../../apps/capshug/mobile/", import.meta.url);
  const calls: string[] = [];
  const run: Run = (command, args) => {
    calls.push(command);
    return {
      status: 0,
      stdout: JSON.stringify(
        args.includes("runtimeversion:resolve")
          ? { runtimeVersion: "abc" }
          : { ios: { appleTeamId: "ABCDEFGHIJ" } },
      ),
    };
  };
  expect(() =>
    publishUpdate(
      { ...options, localIpa: { path: import.meta.filename, build: "17", sha256: "a".repeat(64) } },
      { mobile: app, eas: readEasJson(app), shell: {}, run },
    ),
  ).toThrow("SHA-256");
  expect(calls).toEqual(["pnpm", "pnpm"]);
});
