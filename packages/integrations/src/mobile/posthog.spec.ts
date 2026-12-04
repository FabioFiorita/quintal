import { recordPostHogBatches, stubReactNative } from "@quintal/mobile-testing/posthog";
import { afterAll, afterEach, describe, expect, vi } from "vitest";
import {
  createExampleAnalytics,
  exampleEventSchemas,
  testAnalytics,
  testErrorReporting,
} from "../testing/index.ts";

const hook = stubReactNative();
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
  });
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
