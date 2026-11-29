import { describe } from "vitest";
import { commands } from "vitest/browser";
import { createLocalAnalytics } from "./local.ts";
import { createPostHogAnalytics } from "./posthog.ts";
import { testAnalytics } from "./testing.ts";

describe("local analytics", () => {
  testAnalytics(() => createLocalAnalytics());
});

describe("PostHog analytics", () => {
  testAnalytics(async () => {
    await commands.recordAnalyticsTransport();
    const analytics = createPostHogAnalytics("phc_contract_test", {
      host: new URL("/__hello_analytics_contract", window.location.href).href,
      allowHeadless: true,
    });
    return { analytics, read: () => commands.readAnalyticsTransport() };
  });
});
