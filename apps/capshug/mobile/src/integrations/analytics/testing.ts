import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records the screens people open and signing in", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
    analytics.signedIn();
    analytics.screenViewed({ screen: "account", locale: "en" });

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
      { event: "signed_in", properties: {} },
      { event: "screen_viewed", properties: { screen: "account", locale: "en" } },
    ]);
  });
}
