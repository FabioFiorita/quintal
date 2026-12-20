import { expect, test } from "vitest";
import { onboardingEventSchemas } from "./index.ts";

const answered = (properties: object) =>
  onboardingEventSchemas.onboarding_question_answered.safeParse({
    flow: "tastik_first_run",
    ...properties,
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
    onboardingEventSchemas.onboarding_question_answered.parse({
      flow: "capshug_first_run",
      step: "pains",
      answers: ["forget"],
    }),
  ).toEqual({ flow: "capshug_first_run", step: "pains" });
});

test("names how the account was made with a code, never the email or the name", () => {
  const { onboarding_account_completed: completed } = onboardingEventSchemas;
  const properties = { flow: "tastik_first_run", step: "save_list", method: "email" };
  expect(completed.parse({ ...properties, email: "ana@example.com", name: "Ana" })).toEqual(
    properties,
  );
  expect(completed.safeParse({ ...properties, method: "ana@example.com" }).success).toBe(false);
});
