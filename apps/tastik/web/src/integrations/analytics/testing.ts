import { expect, test } from "vitest";
import type { Analytics } from "./events.ts";

interface Recorder {
  analytics: Analytics;
  read: () => readonly unknown[] | Promise<readonly unknown[]>;
}

export function testAnalytics(create: () => Recorder | Promise<Recorder>) {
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
