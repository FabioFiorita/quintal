import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
  test("records each screen people open, with its language, the kind of each new list, each invitation sent, the paywall funnel and assistants connecting", async () => {
    const { analytics, read } = await create();
    analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
    analytics.screenViewed({ screen: "not_found", locale: "en" });
    analytics.listCreated("kanban");
    analytics.invitationSent();
    analytics.purchaseStarted({ period: "yearly" });
    analytics.purchaseCompleted({ period: "yearly", free_trial: true });
    analytics.subscriptionChecked({ active: false });
    analytics.assistantConnected({ scope: "read write" });
    analytics.assistantDisconnected();

    await expect.poll(read).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
      { event: "screen_viewed", properties: { screen: "not_found", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban" } },
      { event: "invitation_sent", properties: {} },
      { event: "purchase_started", properties: { period: "yearly" } },
      { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      { event: "subscription_checked", properties: { active: false } },
      { event: "assistant_connected", properties: { scope: "read write" } },
      { event: "assistant_disconnected", properties: {} },
    ]);
  });

  test("records the onboarding funnel with how people found Tastik, refusing any other answer", async () => {
    const { analytics, read } = await create();
    const flow = "tastik_first_run";
    analytics.onboarding({ event: "onboarding_started", properties: { flow, step_count: 9 } });
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow, step: "lists_most", answers: ["groceries"] } as never,
    });
    const refused = () =>
      analytics.onboarding({
        event: "onboarding_question_answered",
        properties: { flow, step: "lists_most", answer: "google" },
      });
    expect(refused).toThrow("Only found_us sends its answer to analytics");
    expect(refused).not.toThrow(/google/);
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow, step: "found_us", answer: "instagram" },
    });
    analytics.onboarding({ event: "onboarding_completed", properties: { flow } });

    await expect.poll(read).toEqual([
      { event: "onboarding_started", properties: { flow, step_count: 9 } },
      { event: "onboarding_question_answered", properties: { flow, step: "lists_most" } },
      {
        event: "onboarding_question_answered",
        properties: { flow, step: "found_us", answer: "instagram" },
      },
      { event: "onboarding_completed", properties: { flow } },
    ]);
  });
}
