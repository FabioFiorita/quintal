import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records each screen people open, with its language, the kind of each new list and the paywall funnel", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
    analytics.screenViewed({ screen: "not_found", locale: "en" });
    analytics.listCreated("kanban");
    analytics.purchaseStarted({ period: "yearly" });
    analytics.purchaseCompleted({ period: "yearly", free_trial: true });
    analytics.subscriptionChecked({ active: false });

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
      { event: "screen_viewed", properties: { screen: "not_found", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban" } },
      { event: "purchase_started", properties: { period: "yearly" } },
      { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      { event: "subscription_checked", properties: { active: false } },
    ]);
  });
}
