import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import {
  createExampleAnalytics,
  exampleEventSchemas,
  testAnalytics,
  testErrorReporting,
} from "../testing/index.ts";

const hook = stubReactNative();
const phoneContexts = [
  { where: "screen", fatal: false },
  { where: "app", fatal: true },
] as const;
const project = { key: "phc_mobile_contract_test", host: "https://us.i.posthog.com" };

afterEach(() => vi.unstubAllGlobals());
afterAll(() => hook.deregister());

describe("PostHog error reporting", () => {
  testErrorReporting(async () => {
    vi.stubGlobal("__DEV__", true);
    const { batches } = recordPostHogBatches();
    const { createPostHogErrorReporting } = await import("./posthog.ts");
    return {
      reporting: createPostHogErrorReporting(project),
      read: () =>
        batches
          .filter(({ event }) => event === "$exception")
          .map(({ properties }) => {
            const [exception] = properties["$exception_list"] as { value: string }[];
            return {
              message: exception?.value,
              where: properties["where"],
              fatal: properties["fatal"],
            };
          }),
    };
  }, phoneContexts);
});

describe("PostHog analytics", () => {
  testAnalytics(async () => {
    vi.stubGlobal("__DEV__", true);
    const { batches, paths } = recordPostHogBatches();
    const { createPostHogAnalytics } = await import("./posthog.ts");
    return {
      analytics: createPostHogAnalytics(createExampleAnalytics, project, exampleEventSchemas),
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
});

test("PostHog analytics sends only the properties an event declares, even from a loose schema", async () => {
  vi.stubGlobal("__DEV__", true);
  const { batches } = recordPostHogBatches();
  const { createPostHogAnalytics } = await import("./posthog.ts");
  const analytics = createPostHogAnalytics(createExampleAnalytics, project, {
    screen_viewed: exampleEventSchemas.screen_viewed.loose(),
    signed_in: exampleEventSchemas.signed_in.loose(),
  });
  analytics.screenViewed("home");
  analytics.signedIn();
  const sent = { $geoip_disable: true, $process_person_profile: false };
  await expect
    .poll(() => batches.map(({ event, properties }) => ({ event, properties })))
    .toEqual([
      { event: "screen_viewed", properties: { screen: "home", ...sent } },
      { event: "signed_in", properties: sent },
    ]);
});
