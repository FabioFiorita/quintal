import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

type AnalyticsRecorder = {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
};

export function testAnalytics(create: () => AnalyticsRecorder | Promise<AnalyticsRecorder>) {
  test("records screen views, named events, and caught errors with their context", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed("greetings");
    analytics.event("greeting_created", { screen: "greetings" });
    const exportProperties = { screen: "greetings" as const, count: 2, name: "Private name" };
    analytics.event("greetings_exported", exportProperties);
    analytics.errorCaught({ boundary: "app_root" });

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "greetings" } },
      { event: "greeting_created", properties: { screen: "greetings" } },
      { event: "greetings_exported", properties: { screen: "greetings", count: 2 } },
      { event: "error_caught", properties: { boundary: "app_root" } },
    ]);
  });
}
