import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records page views, the chips people choose and the calls to action they press", async () => {
    const { analytics, read } = await create();
    analytics.pageViewed({ page: "privacy", locale: "pt-BR" });
    analytics.heroChoiceChosen("project");
    analytics.callToActionClicked({ place: "hero", action: "start" });
    analytics.callToActionClicked({ place: "sticky", action: "app_store" });

    await expect.poll(read).toEqual([
      { event: "page_viewed", properties: { page: "privacy", locale: "pt-BR" } },
      { event: "hero_choice_chosen", properties: { choice: "project" } },
      { event: "call_to_action_clicked", properties: { place: "hero", action: "start" } },
      { event: "call_to_action_clicked", properties: { place: "sticky", action: "app_store" } },
    ]);
  });
}
