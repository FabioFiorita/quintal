import { exampleEventSchemas } from "@quintal/integrations/testing";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import { afterAll, afterEach, expect, test, vi } from "vitest";

const hook = stubReactNative();

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
}));
vi.mock("expo-crypto", () => ({}));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("@quintal/auth/native-sign-in/mobile", () => ({ createNativeSignIn: () => ({}) }));
vi.mock("@quintal/import/device/mobile", () => ({ createPhoneOldAppData: () => ({}) }));
vi.mock("@quintal/integrations/haptics/mobile", () => ({ createExpoHaptics: () => ({}) }));
vi.mock("@quintal/integrations/review/mobile", () => ({ createExpoStoreReview: () => ({}) }));
vi.mock("@quintal/integrations/speech/mobile", () => ({ createExpoSpeech: () => ({}) }));
vi.mock("@quintal/subscriptions/mobile/purchases/revenuecat", () => ({
  startPurchases: () => ({}),
}));

afterEach(() => vi.unstubAllGlobals());
afterAll(() => hook.deregister());

async function start(postHogKey: string | undefined, { keptOnDevice = false } = {}) {
  vi.stubGlobal("__DEV__", false);
  const { startPhoneIntegrations } = await import("./start-integrations.ts");
  return startPhoneIntegrations({
    product: { name: "Example", prefix: "example" },
    locale: "en",
    eventSchemas: exampleEventSchemas,
    reviewRule: { minDistinctDays: 7 },
    firstRunOnDevice: () => ({}),
    settings: {
      postHogKey,
      revenueCatKey: undefined,
      revenueCatTestStore: undefined,
      revenueCatPreviewOffering: undefined,
      googleWebClientId: undefined,
      googleIosClientId: undefined,
      server: undefined,
    },
    development: undefined,
    keptOnDevice: keptOnDevice
      ? await import("@quintal/integrations/mobile/kept-on-device")
      : undefined,
  });
}

test("refuses to start a release build without a PostHog key", async () => {
  await expect(start(" ")).rejects.toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});

test("a development build keeps analytics and errors on the phone, and a release sends them", async () => {
  const { batches } = recordPostHogBatches();
  const development = await start(undefined, { keptOnDevice: true });
  development.analytics.record("screen_viewed", { screen: "settings" });
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  const release = await start("phc_mobile_contract_test");
  release.analytics.record("screen_viewed", { screen: "home" });

  await expect.poll(() => batches.map(({ event }) => event)).toContain("screen_viewed");
  expect(batches.map(({ properties }) => properties["screen"])).toEqual(["home"]);
  for (const { devTools, importDevTools } of [development, release]) {
    expect([devTools, importDevTools]).toEqual([undefined, undefined]);
  }
});
