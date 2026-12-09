import { describe, expect, test } from "vitest";
import {
  answerLimits,
  answerProblem,
  defineOnboarding,
  foundUsQuestion,
  onboardingAnswersSchema,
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

  test("lets the product ask for its own fields as form steps, with the demo after them so people try what they just entered", () => {
    const flow = {
      id: "first_medicine",
      steps: [
        promise,
        { kind: "question", id: "for_whom", choice: "one", options: ["me", "someone"] },
        { kind: "form", id: "medicine" },
        { kind: "form", id: "stock" },
        { kind: "demo", id: "take" },
        goal,
        { kind: "reveal", id: "review" },
        account,
        paywall,
      ],
    };
    expect(problems(flow)).toEqual([]);
  });

  test("keeps form steps after the promise and before the progress step", () => {
    expect(
      problems({
        id: "late_form",
        steps: [
          promise,
          goal,
          { kind: "reveal", id: "plan" },
          { kind: "form", id: "late" },
          account,
          paywall,
        ],
      }),
    ).toEqual([
      "Step late (form) comes after plan (reveal). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
    ]);
  });

  test("accepts a short flow sized to a low-pain product", () => {
    expect(problems({ id: "short", steps: [promise, goal, account, paywall] })).toEqual([]);
  });

  test("starts with the promise, whose Sign in link lets people with an account skip the questions", () => {
    expect(problems({ id: "no_promise", steps: [goal, account, paywall] })).toEqual([
      "Start with the promise step: it carries the Sign in link that people with an account or an invitation use to skip the questions. Put a promise step first.",
    ]);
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

  test("may confirm a new account's email between the account and the paywall, once", () => {
    const confirm = { kind: "confirm", id: "confirm_email" } as const;
    expect(problems({ id: "confirms", steps: [promise, goal, account, confirm, paywall] })).toEqual(
      [],
    );
    expect(
      problems({ id: "early_confirm", steps: [promise, goal, confirm, account, paywall] }),
    ).toEqual([
      "Step save (account) comes after confirm_email (confirm). Keep the order promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall.",
    ]);
    expect(
      problems({
        id: "two_confirms",
        steps: [promise, goal, account, confirm, { ...confirm, id: "again" }, paywall],
      }),
    ).toEqual(["Use one confirm step, not 2."]);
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

  test("asks at least one question", () => {
    expect(
      problems({ id: "no_questions", steps: [{ kind: "promise", id: "p" }, account, paywall] }),
    ).toEqual(["Ask at least one question."]);
  });

  test("has no rating step, because Apple restricts asking for a rating inside onboarding", () => {
    expect(
      onboardingFlowSchema.safeParse({
        id: "rating",
        steps: [promise, goal, { kind: "rating", id: "rate_us" }, account, paywall],
      }).success,
    ).toBe(false);
  });

  test("refuses repeated step ids, repeated options and impossible limits", () => {
    expect(
      problems({
        id: "broken",
        steps: [
          promise,
          goal,
          { ...goal, choice: "many", options: ["a", "a"] },
          { kind: "question", id: "limits", choice: "many", options: ["a", "b"], min: 3 },
          { kind: "question", id: "single", choice: "one", options: ["a", "b"], max: 1 },
          account,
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

  test("asks how people found the product with the same codes in every app", () => {
    expect(foundUsQuestion).toEqual({
      kind: "question",
      id: "found_us",
      choice: "one",
      options: [
        "app_store",
        "friend_or_family",
        "instagram",
        "tiktok",
        "youtube",
        "google",
        "somewhere_else",
      ],
    });
  });

  test("uses snake_case codes, so analytics and answers stay stable", () => {
    expect(problems({ id: "First Run", steps: [promise, goal, account, paywall] })).toEqual([
      "Use a snake_case code, like first_list.",
    ]);
  });

  test("refuses an invalid flow where the product defines it", () => {
    expect(() => defineOnboarding({ id: "broken", steps: [promise, goal, account] })).toThrow(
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
