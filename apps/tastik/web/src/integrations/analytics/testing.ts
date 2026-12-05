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

  test("records the onboarding funnel and drops anything beyond its declared properties", async () => {
    const { analytics, read } = await create();
    const flow = "tastik_first_run";
    analytics.onboarding({ event: "onboarding_started", properties: { flow, step_count: 7 } });
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow, step: "lists_most", answer: ["groceries"] } as never,
    });
    analytics.onboarding({ event: "onboarding_completed", properties: { flow } });

    await expect.poll(read).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 7 } },
      { event: "onboarding_question_answered", properties: { flow, step: "lists_most" } },
      { event: "onboarding_completed", properties: { flow } },
    ]);
  });
}
