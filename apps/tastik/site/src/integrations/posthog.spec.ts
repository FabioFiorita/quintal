import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { createPostHogAnalytics } from "./analytics/posthog.ts";
import { createPostHogErrorReporting } from "./error-reporting/posthog.ts";

const sdkProperties = ["distinct_id", "token", "$process_person_profile", "$geoip_disable"];
const errorProperties = [
  ...sdkProperties,
  "$exception_list",
  "$exception_level",
  "$browser",
  "$browser_version",
  "$os",
  "$os_version",
  "$current_url",
  "where",
];

test("each PostHog integration on one page sends only its own allowed properties", async () => {
  await commands.recordPostHog();
  const options = {
    host: new URL("/__tastik_posthog", window.location.href).href,
    allowHeadless: true,
  };
  const analytics = createPostHogAnalytics("phc_contract_test", options);
  const reporting = createPostHogErrorReporting("phc_contract_test", options);

  analytics.pageViewed({ page: "home", locale: "en" });
  reporting.report(new Error("The list didn't open"), "page");
  analytics.kindChosen("multi");

  await expect
    .poll(async () => (await commands.readPostHog()).map(({ event }) => event))
    .toEqual(["page_viewed", "$exception", "list_kind_chosen"]);
  const captures = await commands.readPostHog();
  for (const { event, properties } of captures) {
    expect(properties["$geoip_disable"]).toBe(true);
    const allowed =
      event === "$exception" ? errorProperties : [...sdkProperties, "page", "locale", "kind"];
    expect(Object.keys(properties).filter((name) => !allowed.includes(name))).toEqual([]);
  }
});
