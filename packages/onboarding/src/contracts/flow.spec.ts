import { describe, expect, test } from "vitest";
import { answerProblem, onboardingFlowSchema, type QuestionStep } from "./index.ts";

const promise = { kind: "promise", id: "promise" } as const;
const account = { kind: "account", id: "save" } as const;
const paywall = { kind: "paywall", id: "paywall" } as const;
const goal = {
  kind: "question",
  id: "goal",
  choice: "one",
  options: ["groceries", "packing"],
} as const;

function problems(flow: unknown) {
  const result = onboardingFlowSchema.safeParse(flow);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("an onboarding flow", () => {
  test("ends with exactly one paywall", () => {
    expect(problems({ id: "no_paywall", steps: [promise, goal, account] })).toEqual([
      "End with the paywall step.",
    ]);
    expect(
      problems({
        id: "two_paywalls",
        steps: [promise, goal, account, paywall, { kind: "paywall", id: "again" }],
      }),
    ).toEqual(["Use one paywall step, not 2."]);
  });

  test("creates the account right before the paywall, exactly once, so the purchase happens signed in", () => {
    expect(problems({ id: "no_account", steps: [promise, goal, paywall] })).toEqual([
      "Add an account step right before the paywall, with at most a confirm step between them, so people buy signed in to the account the server checks.",
    ]);
    expect(problems({ id: "early_account", steps: [promise, account, goal, paywall] })).toEqual([
      "Step goal (question) comes after save (account). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
    ]);
    expect(
      problems({
        id: "account_after_reveal_gap",
        steps: [promise, goal, account, { kind: "reveal", id: "plan" }, paywall],
      }),
    ).toEqual([
      "Step plan (reveal) comes after save (account). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
    ]);
    expect(
      problems({
        id: "two_accounts",
        steps: [promise, goal, account, { ...account, id: "again" }, paywall],
      }),
    ).toEqual(["Use one account step, not 2."]);
  });
});

describe("an answer", () => {
  const many: QuestionStep = {
    kind: "question",
    id: "pains",
    choice: "many",
    options: ["forget", "run_out", "mix_up", "travel"],
    min: 2,
    max: 3,
  };

  test("to a multi-choice question stays within its limits", () => {
    expect(answerProblem(many, [])).toBe("missing");
    expect(answerProblem({ ...many, min: undefined }, [])).toBe("missing");
    expect(answerProblem(many, ["forget"])).toBe("too_few");
    expect(answerProblem(many, ["forget", "travel"])).toBeUndefined();
    expect(answerProblem(many, ["forget", "run_out", "mix_up", "travel"])).toBe("too_many");
    expect(answerProblem(many, ["forget", "forget"])).toBe("unknown_option");
  });
});
