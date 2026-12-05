import { describe, expect, test } from "vitest";
import {
  answerLimits,
  answerProblem,
  defineOnboarding,
  onboardingAnswersSchema,
  onboardingFlowSchema,
  type QuestionStep,
} from "./index.ts";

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
  test("accepts the full sequence from promise to paywall", () => {
    const flow = {
      id: "full",
      steps: [
        { kind: "promise", id: "promise" },
        { kind: "demo", id: "demo" },
        goal,
        { kind: "question", id: "pains", choice: "many", options: ["a", "b", "c"], min: 2 },
        { kind: "progress", id: "building", milliseconds: 2500 },
        { kind: "reveal", id: "plan" },
        paywall,
      ],
    };
    expect(problems(flow)).toEqual([]);
    expect(defineOnboarding(flow as never)).toBe(flow);
  });

  test("accepts a short flow sized to a low-pain product", () => {
    expect(problems({ id: "short", steps: [goal, paywall] })).toEqual([]);
  });

  test("keeps the playbook order", () => {
    expect(
      problems({ id: "shuffled", steps: [goal, { kind: "promise", id: "promise" }, paywall] }),
    ).toEqual([
      "Step promise (promise) comes after goal (question). Keep the order promise → demo → question → progress → reveal → paywall.",
    ]);
  });

  test("ends with exactly one paywall", () => {
    expect(problems({ id: "no_paywall", steps: [goal] })).toEqual(["End with the paywall step."]);
    expect(
      problems({ id: "two_paywalls", steps: [goal, paywall, { kind: "paywall", id: "again" }] }),
    ).toEqual(["Use one paywall step, not 2."]);
  });

  test("asks at least one question", () => {
    expect(
      problems({ id: "no_questions", steps: [{ kind: "promise", id: "p" }, paywall] }),
    ).toEqual(["Ask at least one question."]);
  });

  test("has no rating step, because Apple restricts asking for a rating inside onboarding", () => {
    expect(
      onboardingFlowSchema.safeParse({
        id: "rating",
        steps: [goal, { kind: "rating", id: "rate_us" }, paywall],
      }).success,
    ).toBe(false);
  });

  test("refuses repeated step ids, repeated options and impossible limits", () => {
    expect(
      problems({
        id: "broken",
        steps: [
          goal,
          { ...goal, choice: "many", options: ["a", "a"] },
          { kind: "question", id: "limits", choice: "many", options: ["a", "b"], min: 3 },
          { kind: "question", id: "single", choice: "one", options: ["a", "b"], max: 1 },
          paywall,
        ],
      }),
    ).toEqual([
      "Step goal appears twice.",
      "Question goal lists an option twice.",
      "Question limits asks for 3 to 2 of 2 options.",
      "Question single picks one option, so it takes no min or max.",
    ]);
  });

  test("uses snake_case codes, so analytics and answers stay stable", () => {
    expect(problems({ id: "First Run", steps: [goal, paywall] })).toEqual([
      "Use a snake_case code, like first_list.",
    ]);
  });

  test("refuses an invalid flow where the product defines it", () => {
    expect(() => defineOnboarding({ id: "broken", steps: [goal] })).toThrow(
      "End with the paywall step.",
    );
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

  test("to a single-choice question is exactly one known option", () => {
    expect(answerLimits(goal)).toEqual({ min: 1, max: 1 });
    expect(answerProblem(goal, [])).toBe("missing");
    expect(answerProblem(goal, ["packing"])).toBeUndefined();
    expect(answerProblem(goal, ["groceries", "packing"])).toBe("too_many");
    expect(answerProblem(goal, ["camping"])).toBe("unknown_option");
  });

  test("to a multi-choice question stays within its limits", () => {
    expect(answerProblem(many, [])).toBe("missing");
    expect(answerProblem(many, ["forget"])).toBe("too_few");
    expect(answerProblem(many, ["forget", "travel"])).toBeUndefined();
    expect(answerProblem(many, ["forget", "run_out", "mix_up", "travel"])).toBe("too_many");
    expect(answerProblem(many, ["forget", "forget"])).toBe("unknown_option");
  });

  test("to a multi-choice question defaults to at least one and at most all", () => {
    const open: QuestionStep = { ...many, min: undefined, max: undefined };
    expect(answerLimits(open)).toEqual({ min: 1, max: 4 });
    expect(answerProblem({ ...open, min: 0 }, [])).toBeUndefined();
  });

  test("sets are keyed by question code", () => {
    expect(onboardingAnswersSchema.safeParse({ goal: ["packing"] }).success).toBe(true);
    expect(onboardingAnswersSchema.safeParse({ Goal: ["packing"] }).success).toBe(false);
  });
});
