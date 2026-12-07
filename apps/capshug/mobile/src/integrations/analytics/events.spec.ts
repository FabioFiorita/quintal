import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { expect, test } from "vitest";
import { createAnalytics } from "./events.ts";

test("records the screens people open, signing in and sharing a report", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.screenViewed({ screen: "sign-in", locale: "pt-BR" });
  analytics.signedIn();
  analytics.screenViewed({ screen: "account", locale: "en" });
  analytics.reportShared({ period: "six_months", narrowed: true });

  await expect.poll(read).toEqual([
    { event: "screen_viewed", properties: { screen: "sign-in", locale: "pt-BR" } },
    { event: "signed_in", properties: {} },
    { event: "screen_viewed", properties: { screen: "account", locale: "en" } },
    { event: "report_shared", properties: { period: "six_months", narrowed: true } },
  ]);
});

test("records the paywall and onboarding funnels with how people found Capshug and no other answer", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.purchaseStarted({ period: "yearly" });
  analytics.purchaseCompleted({ period: "yearly", free_trial: true });
  analytics.purchasesRestored();
  analytics.subscriptionChecked({ active: false });
  analytics.onboarding({
    event: "onboarding_question_answered",
    properties: { flow: "capshug_first_run", step: "trouble", answers: ["stock"] } as never,
  });
  expect(() =>
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow: "capshug_first_run", step: "trouble", answer: "google" },
    }),
  ).toThrow("Only found_us sends its answer to analytics");
  expect(() =>
    analytics.onboarding({
      event: "onboarding_question_answered",
      properties: { flow: "capshug_first_run", step: "trouble", answer: "google" },
    }),
  ).not.toThrow(/"google"/);
  analytics.onboarding({
    event: "onboarding_question_answered",
    properties: { flow: "capshug_first_run", step: "found_us", answer: "tiktok" },
  });

  await expect.poll(read).toEqual([
    { event: "purchase_started", properties: { period: "yearly" } },
    { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
    { event: "purchases_restored", properties: {} },
    { event: "subscription_checked", properties: { active: false } },
    {
      event: "onboarding_question_answered",
      properties: { flow: "capshug_first_run", step: "trouble" },
    },
    {
      event: "onboarding_question_answered",
      properties: { flow: "capshug_first_run", step: "found_us", answer: "tiktok" },
    },
  ]);
});

test("records a dose taken with only whether it was on time or late", async () => {
  const { analytics, read } = createLocalAnalytics(createAnalytics);
  analytics.doseTaken({ timing: "on_time" });
  analytics.doseTaken({ timing: "late", medicine: "Losartana" } as never);
  expect(() => analytics.doseTaken({ timing: "early" } as never)).toThrow();

  await expect.poll(read).toEqual([
    { event: "dose_taken", properties: { timing: "on_time" } },
    { event: "dose_taken", properties: { timing: "late" } },
  ]);
});
