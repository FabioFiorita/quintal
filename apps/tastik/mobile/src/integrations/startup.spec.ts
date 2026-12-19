import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import type { Integrations } from "./startup.ts";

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

test("only a release build asks the store for a review, once there are 10 changes on 7 different days", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.useFakeTimers({ toFake: ["Date"] });
  const { startIntegrations } = await import("./startup.ts");
  const useOnDays = async (build: Integrations, days: readonly number[]) => {
    for (const day of days) {
      vi.setSystemTime(new Date(2026, 0, 5 + day, 9));
      await build.reviewPrompt.recordAction();
    }
  };

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  await useOnDays(startIntegrations("en"), [0, 0, 0, 0, 1, 2, 3, 4, 5, 6]);
  expect(storeReview.requests).toBe(0);

  device.clear();
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const release = startIntegrations("en");
  await useOnDays(release, [0, 0, 0, 0, 0, 1, 2, 3, 4, 5]);
  expect(storeReview.requests).toBe(0);
  await useOnDays(release, [6]);
  expect(storeReview.requests).toBe(1);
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

test("a preview build names a crash on the error screen, and a release build doesn't", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");
  const crash = new TypeError("format.formatToParts is not a function");

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  expect(startIntegrations("en").errorDetail?.(crash)).toBe(
    "TypeError: format.formatToParts is not a function",
  );

  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").errorDetail).toBeUndefined();
});

test("never reuses device consent or another account's consent for sending tag names", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubEnv("EXPO_PUBLIC_TASTIK_INTEGRATIONS", "development");
  const { startIntegrations } = await import("./startup.ts");
  device.set("ai-choice", JSON.stringify({ enabled: true, openaiConsent: true }));
  device.set("ai-choice:openai-tags:first", JSON.stringify({ enabled: true, openaiConsent: true }));
  device.set("ai-choice:openai-tags:off", JSON.stringify({ enabled: false, openaiConsent: false }));
  const choice = startIntegrations("en").aiChoice;
  expect(await choice("off").load()).toEqual({ enabled: false, consented: false });
  const first = choice("first");
  expect((await first.load()).consented).toBe(false);
  await first.allow();
  expect((await choice("second").load()).consented).toBe(false);
  expect((await startIntegrations("pt-BR").aiChoice("first").load()).consented).toBe(true);
});
