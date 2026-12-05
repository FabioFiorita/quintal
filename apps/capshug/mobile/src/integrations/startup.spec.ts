import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";

const hook = stubReactNative();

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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
afterAll(() => hook.deregister());

test("refuses to start a release build without a PostHog key", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", " ");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations()).toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});

test("a development build keeps analytics and error reports on the device", async () => {
  vi.stubGlobal("__DEV__", false);
  const { batches } = recordPostHogBatches();
  const { startIntegrations } = await import("./startup.ts");

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  const development = startIntegrations();
  development.analytics.screenViewed({ screen: "account", locale: "en" });
  development.reporting.report(new Error("development"), { where: "app", fatal: false });

  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  startIntegrations().analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });

  await expect.poll(() => batches.map(({ event }) => event)).toContain("screen_viewed");
  expect(batches.map(({ properties }) => properties["screen"])).toEqual(["sign-in"]);
});

test("refuses a PostHog key in a development build", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_CAPSHUG_INTEGRATIONS", "development");
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const { startIntegrations } = await import("./startup.ts");
  expect(() => startIntegrations()).toThrow("Development builds send no analytics");
});
