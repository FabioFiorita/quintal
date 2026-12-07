import { expect, test } from "vitest";
import { onboardingEvent, onboardingEventSchemas } from "./index.ts";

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

test("keeps the answers themselves out of the events", () => {
  expect(
    onboardingEvent("onboarding_question_answered", {
      flow: "capshug_first_run",
      step: "pains",
      answer: ["forget"],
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
