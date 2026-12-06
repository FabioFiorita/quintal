import { describe } from "vitest";
import { commands } from "vitest/browser";
import { createPostHogAnalytics } from "./posthog.ts";
import { testAnalytics } from "./testing.ts";

const sdkProperties = new Set([
  "distinct_id",
  "token",
  "$process_person_profile",
  "$geoip_disable",
]);

describe("PostHog analytics", () => {
  testAnalytics(async () => {
    await commands.recordPostHog();
    const analytics = createPostHogAnalytics("phc_contract_test", {
      host: new URL("/__capshug_posthog", window.location.href).href,
      allowHeadless: true,
    });
    const read = async () =>
      (await commands.readPostHog()).map(({ event, properties }) => ({
        event,
        properties: Object.fromEntries(
          Object.entries(properties).filter(([name]) => !sdkProperties.has(name)),
        ),
      }));
    return { analytics, read };
  });
});
