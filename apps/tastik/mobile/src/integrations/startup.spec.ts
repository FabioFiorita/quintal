import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";

const hook = stubReactNative();

vi.mock("react-native-purchases", () => ({
  default: { PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {}, configure: () => {} },
}));

vi.mock("react-native-purchases-ui", () => ({ default: { Paywall: () => null } }));

vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-document-picker", () => ({}));
vi.mock("expo-file-system", () => ({
  Directory: class {
    exists = false;
  },
  Paths: { cache: "file:///cache" },
}));
vi.mock("expo-sharing", () => ({}));
vi.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: { isRecognitionAvailable: () => true },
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

test("a development build keeps analytics and error reports on the device", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  const development = startIntegrations("en");
  development.analytics.listCreated("kanban");
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  startIntegrations("en").analytics.listCreated("simple");

  await expect.poll(() => batches.map(({ event }) => event)).toContain("list_created");
  expect(batches.map(({ properties }) => properties["kind"])).toEqual(["simple"]);
});

test("refuses a PostHog key in a development build", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations("en")).toThrow("Development builds send no analytics");
});

test("development and release builds dictate with the phone's own speech recognition", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { startIntegrations } = await import("./startup.ts");
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  expect(startIntegrations("en").speech.isSupported()).toBe(true);
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").speech.isSupported()).toBe(true);
});

test("preview and release builds have no Developer section", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  expect(startIntegrations("en").devTools).toBeUndefined();

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").devTools).toBeUndefined();
});
