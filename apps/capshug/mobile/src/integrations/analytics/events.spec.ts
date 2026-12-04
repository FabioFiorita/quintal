import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { expect, test } from "vitest";
import { createAnalytics } from "./events.ts";

test("records the screens people open and signing in", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
  analytics.signedIn();
  analytics.screenViewed({ screen: "account", locale: "en" });

  await expect.poll(read).toEqual([
    { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
    { event: "signed_in", properties: {} },
    { event: "screen_viewed", properties: { screen: "account", locale: "en" } },
  ]);
});
