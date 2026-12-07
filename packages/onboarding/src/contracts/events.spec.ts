import { expect, test } from "vitest";
import { onboardingEvent, onboardingEventSchemas } from "./index.ts";

const answered = (properties: object) =>
  onboardingEventSchemas.onboarding_question_answered.safeParse({
    flow: "tastik_first_run",
    ...properties,
  });

test("names the funnel events a product spreads into its analytics schemas", () => {
  expect(Object.keys(onboardingEventSchemas)).toEqual([
    "onboarding_started",
    "onboarding_step_viewed",
    "onboarding_question_answered",
    "onboarding_account_completed",
    "onboarding_skipped",
    "onboarding_completed",
  ]);
});

test("lets an answer reach analytics only from found_us, as one of its shared codes", () => {
  expect(answered({ step: "found_us", answer: "instagram" }).success).toBe(true);
  expect(answered({ step: "lists_most" }).success).toBe(true);
  for (const [refused, value] of [
    [{ step: "lists_most", answer: "instagram" }, "instagram"],
    [{ step: "found_us", answer: "my_cousin" }, "my_cousin"],
    [{ step: "found_us", answer: "My cousin told me" }, "cousin"],
    [{ step: "found_us", answer: ["tiktok", "instagram"] }, '["tiktok"'],
  ] as const) {
    const result = answered(refused);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).not.toContain(value);
  }
});

test("keeps the answers themselves out of the events", () => {
  expect(
    onboardingEvent("onboarding_question_answered", {
      flow: "capshug_first_run",
      step: "pains",
      answers: ["forget"],
    } as never),
  ).toEqual({
    event: "onboarding_question_answered",
    properties: { flow: "capshug_first_run", step: "pains" },
  });
});

test("refuses a step view without the kind the paywall rate is counted from", () => {
  expect(() =>
    onboardingEvent("onboarding_step_viewed", {
      flow: "tastik_first_run",
      step: "paywall",
      position: 4,
      step_count: 4,
    } as never),
  ).toThrow();
});

test("names how the account was made with a code, never the email or the name", () => {
  expect(
    onboardingEvent("onboarding_account_completed", {
      flow: "tastik_first_run",
      step: "save_list",
      method: "email",
      email: "ana@example.com",
      name: "Ana",
    } as never),
  ).toEqual({
    event: "onboarding_account_completed",
    properties: { flow: "tastik_first_run", step: "save_list", method: "email" },
  });
  expect(() =>
    onboardingEvent("onboarding_account_completed", {
      flow: "tastik_first_run",
      step: "save_list",
      method: "ana@example.com",
    } as never),
  ).toThrow();
});
