import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records the screens people open, with their language", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
    analytics.screenViewed({ screen: "lists", locale: "en" });

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
  });
}
