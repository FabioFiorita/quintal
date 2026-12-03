import { afterAll, afterEach, expect, test, vi } from "vitest";
import { stubReactNative } from "./posthog-transport.ts";

const hook = stubReactNative();

vi.mock("react-native-purchases", () => ({
  default: { PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {}, configure: () => {} },
}));

vi.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light" },
  impactAsync: async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
afterAll(() => hook.deregister());

test("refuses to start a release build without a PostHog key", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", " ");
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations("en")).toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});

test("refuses to start a release build that can't sell the subscription", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", " ");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations("en")).toThrow("Set EXPO_PUBLIC_REVENUECAT_KEY");
});
