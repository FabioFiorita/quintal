import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records each page view with its page and language, and nothing else", async () => {
    const { analytics, read } = await create();
    analytics.pageViewed({ page: "privacy", locale: "pt-BR" });
    analytics.pageViewed({ page: "home", locale: "en" });

    await expect.poll(read).toEqual([
      { event: "page_viewed", properties: { page: "privacy", locale: "pt-BR" } },
      { event: "page_viewed", properties: { page: "home", locale: "en" } },
    ]);
  });

  test("refuses a page the site doesn't have", async () => {
    const { analytics } = await create();
    expect(() => analytics.pageViewed({ page: "account" as "home", locale: "en" })).toThrow();
  });
}
