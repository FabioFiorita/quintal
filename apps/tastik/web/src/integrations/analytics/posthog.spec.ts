import { describe, expect, test } from "vitest";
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
      host: new URL("/__tastik_posthog", window.location.href).href,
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

test("PostHog analytics keeps one anonymous ID in the browser across visits, with no cookie and no person profile", async () => {
  await commands.recordPostHog();
  localStorage.clear();
  const visit = () =>
    createPostHogAnalytics("phc_contract_test", {
      host: new URL("/__tastik_posthog", window.location.href).href,
      allowHeadless: true,
    });

  visit().screenViewed({ screen: "lists", locale: "en" });
  visit().screenViewed({ screen: "account", locale: "en" });
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(2);
  const [first, second] = await commands.readPostHog();
  localStorage.clear();
  visit().screenViewed({ screen: "lists", locale: "en" });
  await expect.poll(async () => (await commands.readPostHog()).length).toBe(3);
  const cleared = (await commands.readPostHog())[2];

  expect(first?.properties["distinct_id"]).toBeTypeOf("string");
  expect(second?.properties["distinct_id"]).toBe(first?.properties["distinct_id"]);
  expect(cleared?.properties["distinct_id"]).not.toBe(first?.properties["distinct_id"]);
  expect(first?.properties["$process_person_profile"]).toBe(false);
  expect(document.cookie).not.toContain("ph_");
});
