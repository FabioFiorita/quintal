import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";

const hook = stubReactNative();

vi.mock("react-native-purchases", () => ({
  default: { PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {}, configure: () => {} },
}));

vi.mock("react-native-purchases-ui", () => ({ default: { Paywall: () => null } }));
vi.mock("expo-apple-authentication", () => ({}));
vi.mock("@react-native-google-signin/google-signin", () => ({}));

vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: { isRecognitionAvailable: () => true },
}));
vi.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
  impactAsync: async () => {},
  selectionAsync: async () => {},
  notificationAsync: async () => {},
}));
vi.mock("expo-file-system", () => ({
  Directory: class {
    exists = false;
  },
  Paths: { cache: "file:///cache" },
}));
vi.mock("expo-sharing", () => ({}));
vi.mock("expo-sqlite", () => ({}));
vi.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000001" }));
vi.mock("expo-task-manager", () => ({ defineTask: () => {} }));
vi.mock("@quintal/apple/mobile", async () => {
  const { noAlarmClock } = await import("@quintal/apple");
  return {
    cancelAllAlarms: async () => 0,
    createAppleAlarmClock: () => noAlarmClock,
  };
});
vi.mock("react-native", () => ({ Linking: {}, Platform: { OS: "ios" } }));
vi.mock("expo-notifications", () => ({
  setNotificationHandler: () => {},
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  registerTaskAsync: async () => null,
}));

const device = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => device.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      device.set(key, value);
    },
    removeItem: async (key: string) => {
      device.delete(key);
    },
  },
}));

const storeReview = vi.hoisted(() => ({ requests: 0 }));
vi.mock("expo-store-review", () => ({
  isAvailableAsync: async () => true,
  requestReview: async () => {
    storeReview.requests += 1;
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  device.clear();
  storeReview.requests = 0;
});
afterAll(() => hook.deregister());

test("a development build keeps analytics and error reports on the device", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  const development = startIntegrations("en");
  development.analytics.record("screen_viewed", { screen: "account", locale: "en" });
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  startIntegrations("en").analytics.record("screen_viewed", { screen: "sign-in", locale: "pt-BR" });

  await expect.poll(() => batches.map(({ event }) => event)).toContain("screen_viewed");
  expect(batches.map(({ properties }) => properties["screen"])).toEqual(["sign-in"]);
});

test("preview and release builds have no Developer section", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  expect(startIntegrations("en").devTools).toBeUndefined();
  expect(startIntegrations("en").importDevTools).toBeUndefined();

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").devTools).toBeUndefined();
  expect(startIntegrations("en").importDevTools).toBeUndefined();
});
