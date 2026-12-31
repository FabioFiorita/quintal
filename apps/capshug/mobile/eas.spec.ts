import { appleAppIds, appSchemes } from "@capshug/contracts";
import { afterEach, expect, test, vi } from "vitest";
import { appleAppIdFor } from "../../../tooling/release/apple-app-ids.ts";
import { readEasJson } from "../../../tooling/release/eas-profile.ts";
import widget from "./targets/widget/expo-target.config.json" with { type: "json" };

const { build } = readEasJson(new URL("./", import.meta.url));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test.each(["local", "production", "development"])(
  "%s installs with its own app and widget identity",
  async (profile) => {
    const env = build[profile]?.env;
    vi.stubEnv("EXPO_PUBLIC_CAPSHUG_VARIANT", env?.EXPO_PUBLIC_CAPSHUG_VARIANT);
    vi.stubEnv("EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS", env?.EXPO_PUBLIC_CAPSHUG_CRITICAL_ALERTS);
    const { default: config } = await import("./app.config.ts");
    const { appleTeamId, bundleId, appGroup, scheme } = await import("./identity.ts");
    const registration = appleAppIdFor("capshug", profile);
    const isDev = profile === "development";
    expect(config.name).toBe(isDev ? "Capshug Dev" : "Capshug");
    expect(config.scheme).toBe(isDev ? appSchemes.development : appSchemes.production);
    expect(config.scheme).toBe(scheme);
    expect(bundleId).toBe(registration.bundleIdentifier);
    expect(config.ios?.bundleIdentifier).toBe(bundleId);
    expect(config.android?.package).toBe(bundleId);
    expect(appleAppIds).toContain(`${appleTeamId}.${bundleId}`);
    expect(appGroup).toBe(
      isDev ? "group.com.fabiofiorita.capshug.preview" : "group.com.fabiofiorita.meumedicamento",
    );
    expect(config.ios?.entitlements?.["com.apple.security.application-groups"]).toEqual([appGroup]);
    expect(registration.extensions[0]?.bundleIdentifier).toBe(bundleId + widget.bundleIdentifier);
  },
);

test("Capshug Dev uses the development server and RevenueCat Test Store", () => {
  expect(build.development?.env).toMatchObject({
    EXPO_PUBLIC_CAPSHUG_VARIANT: "development",
    EXPO_PUBLIC_CAPSHUG_SERVER: "https://dev.capshug.fabiofiorita.com",
    EXPO_PUBLIC_REVENUECAT_KEY: expect.stringMatching(/^test_/),
    EXPO_PUBLIC_REVENUECAT_ALLOW_TEST_STORE: "true",
  });
});
