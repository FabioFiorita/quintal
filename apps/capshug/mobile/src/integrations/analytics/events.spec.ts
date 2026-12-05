import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { expect, test } from "vitest";
import { createAnalytics } from "./events.ts";

test("records the screens people open, signing in and sharing a report", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
  analytics.signedIn();
  analytics.screenViewed({ screen: "account", locale: "en" });
  analytics.reportShared({ period: "six_months", narrowed: true });

  await expect.poll(read).toEqual([
    { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
    { event: "signed_in", properties: {} },
    { event: "screen_viewed", properties: { screen: "account", locale: "en" } },
    { event: "report_shared", properties: { period: "six_months", narrowed: true } },
  ]);
});
