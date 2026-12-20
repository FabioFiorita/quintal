import { createLocalAnalytics } from "@quintal/integrations/mobile/local";
import { expect, test } from "vitest";
import { createAnalytics } from "./events.ts";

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
  ).not.toThrow(/google/);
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
