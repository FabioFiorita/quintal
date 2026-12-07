import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { expect, test } from "vitest";
import { createAnalytics } from "./events.ts";

test("records the screens people open, signing in and the kinds of list they create", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
  analytics.signedIn();
  analytics.screenViewed({ screen: "lists", locale: "pt-BR" });
  analytics.screenViewed({ screen: "list", locale: "en" });
  analytics.listCreated("kanban");
  analytics.purchaseStarted({ period: "yearly" });
  analytics.purchaseCompleted({ period: "yearly", free_trial: true });
  analytics.purchasesRestored();
  analytics.subscriptionChecked({ active: true });
  analytics.assistantDisconnected();

  await expect.poll(read).toEqual([
    { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
    { event: "signed_in", properties: {} },
    { event: "screen_viewed", properties: { screen: "lists", locale: "pt-BR" } },
    { event: "screen_viewed", properties: { screen: "list", locale: "en" } },
    { event: "list_created", properties: { kind: "kanban" } },
    { event: "purchase_started", properties: { period: "yearly" } },
    { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
    { event: "purchases_restored", properties: {} },
    { event: "subscription_checked", properties: { active: true } },
    { event: "assistant_disconnected", properties: {} },
  ]);
});

test("records the onboarding funnel with how people found Tastik and no other answer", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  const flow = "tastik_first_run";
  analytics.onboarding({ event: "onboarding_started", properties: { flow, step_count: 9 } });
  analytics.onboarding({
    event: "onboarding_question_answered",
    properties: { flow, step: "lists_most", answers: ["groceries"] } as never,
  });
  expect(() =>
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow, step: "lists_most", answer: "google" },
    }),
  ).toThrow("Only found_us sends its answer to analytics");
  expect(() =>
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow, step: "lists_most", answer: "google" },
    }),
  ).not.toThrow(/"google"/);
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
