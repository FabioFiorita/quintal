import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";

const hook = stubReactNative();

vi.mock("react-native-purchases", () => ({
  default: { PACKAGE_TYPE: {}, PURCHASES_ERROR_CODE: {}, configure: () => {} },
}));

vi.mock("react-native-purchases-ui", () => ({ default: { Paywall: () => null } }));
vi.mock("expo-apple-authentication", () => ({}));
vi.mock("@react-native-google-signin/google-signin", () => ({}));
vi.mock("expo-crypto", () => ({}));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));

vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-document-picker", () => ({}));
vi.mock("expo-file-system", () => ({
  Directory: class {
    exists = false;
  },
  Paths: { cache: "file:///cache" },
}));
vi.mock("expo-sharing", () => ({}));
vi.mock("expo-sqlite", () => ({}));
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

test("refuses to start a release build without a PostHog key", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", " ");
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations("en")).toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});

test("a development build keeps analytics and error reports on the device", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  const development = startIntegrations("en");
  development.analytics.record("list_created", { kind: "kanban" });
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  startIntegrations("en").analytics.record("list_created", { kind: "simple" });

  await expect.poll(() => batches.map(({ event }) => event)).toContain("list_created");
  expect(batches.map(({ properties }) => properties["kind"])).toEqual(["simple"]);
});

test("preview and release builds have no Developer section", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  expect(startIntegrations("en").devTools).toBeUndefined();
  expect(startIntegrations("en").importDevTools).toBeUndefined();

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").devTools).toBeUndefined();
  expect(startIntegrations("en").importDevTools).toBeUndefined();
});

test("never reuses device consent or another account's consent for sending tag names", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  const { startIntegrations } = await import("./startup.ts");
  device.set("ai-choice", JSON.stringify({ enabled: true, aiConsent: true }));
  device.set("ai-choice:first", JSON.stringify({ enabled: true }));
  device.set("ai-choice:off", JSON.stringify({ enabled: false, aiConsent: false }));
  const choice = startIntegrations("en").aiChoice;
  expect(await choice("off").saved()).toEqual({ enabled: false, consented: false });
  const first = choice("first");
  expect((await first.saved()).consented).toBe(false);
  await first.allow();
  expect((await choice("second").saved()).consented).toBe(false);
  expect((await startIntegrations("pt-BR").aiChoice("first").saved()).consented).toBe(true);
});
