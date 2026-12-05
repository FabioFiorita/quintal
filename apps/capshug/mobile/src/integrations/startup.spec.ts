import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";

const hook = stubReactNative();

vi.mock("react-native-purchases", () => ({
  default: { PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {}, configure: () => {} },
}));

vi.mock("react-native-purchases-ui", () => ({ default: { Paywall: () => null } }));

vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: { isRecognitionAvailable: () => true },
}));
vi.mock("expo-file-system", () => ({
  Directory: class {
    exists = false;
  },
  Paths: { cache: "file:///cache" },
}));
vi.mock("expo-sharing", () => ({}));
vi.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000001" }));
vi.mock("expo-task-manager", () => ({ defineTask: () => {} }));
vi.mock("react-native", () => ({ Linking: {}, Platform: { OS: "ios" } }));
vi.mock("expo-notifications", () => ({
  setNotificationHandler: () => {},
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  registerTaskAsync: async () => null,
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

test("a development build keeps analytics and error reports on the device", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  const development = startIntegrations("en");
  development.analytics.screenViewed({ screen: "account", locale: "en" });
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  startIntegrations("en").analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });

  await expect.poll(() => batches.map(({ event }) => event)).toContain("screen_viewed");
  expect(batches.map(({ properties }) => properties["screen"])).toEqual(["sign-in"]);
});

test("refuses a PostHog key in a development build", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations("en")).toThrow("Development builds send no analytics");
});

test("preview and release builds have no Developer section", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  expect(startIntegrations("en").devTools).toBeUndefined();

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").devTools).toBeUndefined();
});
