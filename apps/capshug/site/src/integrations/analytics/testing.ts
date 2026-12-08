import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records page views, the schedules people try and the calls to action they press", async () => {
    const { analytics, read } = await create();
    analytics.pageViewed({ page: "privacy", locale: "pt-BR" });
    analytics.heroChoiceChosen("hours");
    analytics.callToActionClicked({ place: "hero", action: "app_store" });
    analytics.callToActionClicked({ place: "sticky", action: "app_store" });

    await expect.poll(read).toEqual([
      { event: "page_viewed", properties: { page: "privacy", locale: "pt-BR" } },
      { event: "hero_choice_chosen", properties: { choice: "hours" } },
      { event: "call_to_action_clicked", properties: { place: "hero", action: "app_store" } },
      { event: "call_to_action_clicked", properties: { place: "sticky", action: "app_store" } },
    ]);
  });

  test("refuses a page the site doesn't have", async () => {
    const { analytics } = await create();
    expect(() => analytics.pageViewed({ page: "account" as "home", locale: "en" })).toThrow();
  });
}
