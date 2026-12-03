import { afterAll, afterEach, expect, test, vi } from "vitest";
import { recordPostHogBatches, stubReactNative } from "../posthog-transport.ts";
import { testAnalytics } from "./testing.ts";

const hook = stubReactNative();

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
afterAll(() => hook.deregister());

testAnalytics(async () => {
  vi.stubGlobal("__DEV__", true);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  const { batches, paths } = recordPostHogBatches();
  const { createPostHogAnalytics } = await import("./posthog.ts");
  return {
    analytics: createPostHogAnalytics("phc_mobile_contract_test"),
    read: () => {
      expect(paths.every((path) => path === "/batch/")).toBe(true);
      return batches.map(({ event, properties }) => {
        const { $geoip_disable, $process_person_profile, ...declared } = properties;
        expect($geoip_disable).toBe(true);
        expect($process_person_profile).toBe(false);
        return { event, properties: declared };
      });
    },
  };
});

test("refuses to start a release build without a PostHog key", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", " ");
  const { startIntegrations } = await import("../startup.ts");
  expect(startIntegrations).toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});
