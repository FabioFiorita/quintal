import { afterEach, expect, test } from "vitest";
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
  "where",
  "page",
];

const testerUrl = window.location.href;
afterEach(() => window.history.replaceState(null, "", testerUrl));

test("each PostHog integration on one page sends only its own allowed properties and no URL", async () => {
  const visited = new URL(testerUrl);
  visited.searchParams.set("utm_source", "newsletter");
  visited.searchParams.set("gclid", "planted-click-id");
  window.history.replaceState(null, "", visited);
  await commands.recordPostHog();
  const options = {
    host: new URL("/__capshug_posthog", window.location.href).href,
    allowHeadless: true,
  };
  const analytics = createPostHogAnalytics("phc_contract_test", options);
  const reporting = createPostHogErrorReporting("phc_contract_test", options);

  analytics.pageViewed({ page: "home", locale: "en" });
  reporting.report(new Error(`The page didn't load at ${window.location.href}`), {
    where: "page",
    page: "home",
  });
  analytics.pageViewed({ page: "support", locale: "pt-BR" });

  await expect
    .poll(async () => (await commands.readPostHog()).map(({ event }) => event))
    .toEqual(["page_viewed", "$exception", "page_viewed"]);
  const captures = await commands.readPostHog();
  for (const capture of captures) {
    const { event, properties } = capture;
    expect(properties["$geoip_disable"]).toBe(true);
    const allowed = event === "$exception" ? errorProperties : [...sdkProperties, "page", "locale"];
    expect(Object.keys(properties).filter((name) => !allowed.includes(name))).toEqual([]);
    const payload = JSON.stringify(capture);
    expect(payload).not.toContain(visited.search);
    expect(payload).not.toContain("planted-click-id");
    expect(payload).not.toContain("utm_source");
  }
});
