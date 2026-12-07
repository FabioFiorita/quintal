import { expect, test } from "vitest";
import {
  defineOnboarding,
  foundUsQuestion,
  onboardingEvent,
  onboardingEventSchemas,
} from "./index.ts";

const flow = defineOnboarding({
  id: "tastik_first_run",
  steps: [
    { kind: "promise", id: "promise" },
    { kind: "question", id: "lists_most", choice: "one", options: ["groceries", "packing"] },
    foundUsQuestion,
    { kind: "account", id: "save_list" },
    { kind: "paywall", id: "paywall" },
  ],
});
const schemas = onboardingEventSchemas(flow);

test("names the funnel events a product spreads into its analytics schemas", () => {
  expect(Object.keys(schemas)).toEqual([
    "onboarding_started",
    "onboarding_step_viewed",
    "onboarding_question_answered",
    "onboarding_account_completed",
    "onboarding_skipped",
    "onboarding_completed",
  ]);
});

test("lets an answer reach analytics only from a question the flow reports, as one of its codes", () => {
  const answered = (properties: object) =>
    schemas.onboarding_question_answered.safeParse({ flow: flow.id, ...properties }).success;
  expect(answered({ step: "found_us", answer: "instagram" })).toBe(true);
  expect(answered({ step: "lists_most" })).toBe(true);
  expect(answered({ step: "lists_most", answer: "groceries" })).toBe(false);
  expect(answered({ step: "found_us", answer: "my_cousin" })).toBe(false);
  expect(answered({ step: "found_us", answer: "My cousin told me" })).toBe(false);
  expect(answered({ step: "found_us", answer: ["instagram", "tiktok"] })).toBe(false);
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
