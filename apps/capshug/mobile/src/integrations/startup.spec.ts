import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import { purchasesUserId } from "@capshug/client";
import type { Integrations } from "./startup.ts";

const hook = stubReactNative();

const revenueCat = vi.hoisted(() => ({ attributes: [] as Record<string, string | null>[] }));
vi.mock("react-native-purchases", () => ({
  default: {
    PACKAGE_TYPE: {},
    PURCHASES_ERROR_CODE: {},
    configure: () => {},
    isConfigured: async () => true,
    setAttributes: async (attributes: Record<string, string | null>) => {
      revenueCat.attributes.push(attributes);
    },
  },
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
  revenueCat.attributes.length = 0;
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

test("only a release build asks the store for a review, after 10 doses with the first 7 days back", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.useFakeTimers({ toFake: ["Date"] });
  const { startIntegrations } = await import("./startup.ts");
  const takeOnDays = async (build: Integrations, days: readonly number[]) => {
    for (const day of days) {
      vi.setSystemTime(new Date(2026, 11, 4 + day, 9));
      await build.reviewPrompt.recordAction();
    }
  };

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  await takeOnDays(startIntegrations("en"), [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7]);
  expect(storeReview.requests).toBe(0);

  device.clear();
  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const release = startIntegrations("en");
  await takeOnDays(release, [0, 0, 0, 0, 1, 2, 3, 4, 5, 6]);
  expect(storeReview.requests).toBe(0);
  await takeOnDays(release, [7]);
  expect(storeReview.requests).toBe(1);
  await takeOnDays(release, [8, 8, 8, 8, 8, 8, 8, 8, 8, 8]);
  expect(storeReview.requests).toBe(1);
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

test("a preview build names a crash on the error screen, and a release build doesn't", async () => {
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  vi.stubGlobal("__DEV__", false);
  const { startIntegrations } = await import("./startup.ts");
  const crash = new TypeError("format.formatToParts is not a function");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  expect(startIntegrations("en").errorDetail?.(crash)).toBe(
    "TypeError: format.formatToParts is not a function",
  );

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  expect(startIntegrations("en").errorDetail).toBeUndefined();
});

test("a release build gives RevenueCat the anonymous ID its PostHog events carry, and a development build gives none", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_REVENUECAT_KEY", "test_key");
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");
  const account = purchasesUserId({ account: { id: "account-one" } });

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  await startIntegrations("en").purchases.identify(account);
  expect(revenueCat.attributes).toEqual([]);

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const release = startIntegrations("en");
  release.analytics.signedIn();
  await release.purchases.identify(account);
  await expect.poll(() => batches.map(({ event }) => event)).toContain("signed_in");
  expect(revenueCat.attributes).toEqual([{ $posthogUserId: batches[0]?.distinct_id }]);
  expect(batches[0]?.distinct_id).toMatch(/^[0-9a-f-]{36}$/);
});
