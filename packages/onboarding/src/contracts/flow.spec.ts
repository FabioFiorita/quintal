import { describe, expect, test } from "vitest";
import {
  answerLimits,
  answerProblem,
  defineOnboarding,
  foundUsQuestion,
  onboardingFlowSchema,
  type QuestionStep,
} from "./index.ts";

const promise = { kind: "promise", id: "promise" } as const;
const account = { kind: "account", id: "save" } as const;
const paywall = { kind: "paywall", id: "paywall" } as const;
const tip = { kind: "tip", id: "goal_tip" } as const;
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
  test("accepts the full sequence from promise through the account to the paywall", () => {
    const flow = {
      id: "full",
      steps: [
        { kind: "promise", id: "promise" },
        { kind: "demo", id: "demo" },
        goal,
        tip,
        { kind: "question", id: "pains", choice: "many", options: ["a", "b", "c"], min: 2 },
        { kind: "tip", id: "pains_tip" },
        { kind: "progress", id: "building", milliseconds: 2500 },
        { kind: "reveal", id: "plan" },
        account,
        paywall,
      ],
    };
    expect(problems(flow)).toEqual([]);
    expect(defineOnboarding(flow as never)).toBe(flow);
  });

  test("keeps the playbook order", () => {
    expect(
      problems({
        id: "shuffled",
        steps: [goal, promise, account, paywall],
      }),
    ).toEqual([
      "Step promise (promise) comes after goal (question). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
      "Start with the promise step: it carries the Sign in link that people with an account or an invitation use to skip the questions. Put a promise step first.",
    ]);
  });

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

  test("puts each tip right after the question it answers, as many as the product wants", () => {
    expect(
      problems({
        id: "tips",
        steps: [
          promise,
          goal,
          tip,
          { ...goal, id: "second" },
          { ...tip, id: "second_tip" },
          account,
          paywall,
        ],
      }),
    ).toEqual([]);
    expect(problems({ id: "tip_first", steps: [promise, tip, goal, account, paywall] })).toEqual([
      "Tip goal_tip gives something back for an answer, so put it right after a question.",
    ]);
    expect(
      problems({
        id: "tips_in_a_row",
        steps: [promise, goal, tip, { ...tip, id: "again" }, account, paywall],
      }),
    ).toEqual(["Tip again gives something back for an answer, so put it right after a question."]);
    expect(
      problems({
        id: "tip_late",
        steps: [promise, goal, { kind: "reveal", id: "plan" }, tip, account, paywall],
      }),
    ).toEqual([
      "Step goal_tip (tip) comes after plan (reveal). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
      "Tip goal_tip gives something back for an answer, so put it right after a question.",
    ]);
  });

  test("takes found_us only as the shared question, so analytics gets one of its codes", () => {
    const steps = (question: object) => [promise, goal, question, account, paywall];
    expect(problems({ id: "found", steps: steps(foundUsQuestion) })).toEqual([]);
    const shared =
      "Question found_us is the one answer analytics accepts, as one of its shared codes. Put foundUsQuestion from @quintal/onboarding in the flow as it is.";
    expect(
      problems({
        id: "radio",
        steps: steps({ ...foundUsQuestion, options: [...foundUsQuestion.options, "radio"] }),
      }),
    ).toEqual([shared]);
    expect(problems({ id: "many", steps: steps({ ...foundUsQuestion, choice: "many" }) })).toEqual([
      shared,
    ]);
    expect(
      problems({ id: "own", steps: steps({ ...goal, id: "found_us", options: ["a", "b"] }) }),
    ).toEqual([shared]);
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
});
