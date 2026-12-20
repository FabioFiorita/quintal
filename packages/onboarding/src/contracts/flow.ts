import { z } from "zod";
import { foundUsQuestion, isSharedFoundUs } from "./found-us.ts";

export const stepKinds = [
  "promise",
  "demo",
  "question",
  "form",
  "tip",
  "progress",
  "reveal",
  "account",
  "confirm",
  "paywall",
] as const;
type StepKind = (typeof stepKinds)[number];

const phases = {
  promise: 0,
  demo: 1,
  question: 1,
  form: 1,
  tip: 1,
  progress: 3,
  reveal: 4,
  account: 5,
  confirm: 6,
  paywall: 7,
} as const satisfies Record<StepKind, number>;
const order =
  "promise → demo, questions, forms and tips → progress → reveal → account → confirm → paywall";

export const accountMethods = ["apple", "google", "email"] as const;
export type AccountMethod = (typeof accountMethods)[number];

export const codeSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "Use a snake_case code, like first_list.");

const plainStep = <
  Kind extends "promise" | "demo" | "tip" | "reveal" | "account" | "confirm" | "paywall",
>(
  kind: Kind,
) => z.strictObject({ kind: z.literal(kind), id: codeSchema }).readonly();

const questionStepSchema = z
  .strictObject({
    kind: z.literal("question"),
    id: codeSchema,
    choice: z.enum(["one", "many"]),
    options: z.array(codeSchema).min(2).readonly(),
    min: z.number().int().min(0).optional(),
    max: z.number().int().min(1).optional(),
  })
  .readonly();
export type QuestionStep = z.infer<typeof questionStepSchema>;

const progressStepSchema = z
  .strictObject({
    kind: z.literal("progress"),
    id: codeSchema,
    milliseconds: z.number().int().positive().max(10_000),
  })
  .readonly();

const formStepSchema = z
  .strictObject({
    kind: z.literal("form"),
    id: codeSchema,
  })
  .readonly();
export type FormStep = z.infer<typeof formStepSchema>;

const onboardingStepSchema = z.discriminatedUnion("kind", [
  plainStep("promise"),
  plainStep("demo"),
  questionStepSchema,
  formStepSchema,
  plainStep("tip"),
  progressStepSchema,
  plainStep("reveal"),
  plainStep("account"),
  plainStep("confirm"),
  plainStep("paywall"),
]);
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;

export function answerLimits(step: QuestionStep) {
  if (step.choice === "one") return { min: 1, max: 1 };
  return { min: step.min ?? 1, max: step.max ?? step.options.length };
}

function orderProblems(steps: readonly OnboardingStep[]) {
  const problems: string[] = [];
  const ids = steps.map((step) => step.id);
  for (const id of new Set(ids)) {
    if (ids.indexOf(id) !== ids.lastIndexOf(id)) problems.push(`Step ${id} appears twice.`);
  }
  steps.forEach((step, index) => {
    const before = steps[index - 1];
    if (before && phases[before.kind] > phases[step.kind]) {
      problems.push(
        `Step ${step.id} (${step.kind}) comes after ${before.id} (${before.kind}). Keep the order ${order}.`,
      );
    }
    if (step.kind === "tip" && before?.kind !== "question") {
      problems.push(
        `Tip ${step.id} gives something back for an answer, so put it right after a question.`,
      );
    }
  });
  return problems;
}

function countProblems(steps: readonly OnboardingStep[]) {
  const problems: string[] = [];
  for (const kind of stepKinds) {
    const count = steps.filter((step) => step.kind === kind).length;
    if (kind === "question" && count === 0) problems.push("Ask at least one question.");
    if (kind !== "question" && kind !== "form" && kind !== "tip" && count > 1) {
      problems.push(`Use one ${kind} step, not ${count}.`);
    }
  }
  if (!steps.some((step) => step.kind === "account")) {
    problems.push(
      "Add an account step right before the paywall, with at most a confirm step between them, so people buy signed in to the account the server checks.",
    );
  }
  if (steps[0]?.kind !== "promise") {
    problems.push(
      "Start with the promise step: it carries the Sign in link that people with an account or an invitation use to skip the questions. Put a promise step first.",
    );
  }
  if (steps.at(-1)?.kind !== "paywall") problems.push("End with the paywall step.");
  return problems;
}

function questionProblems(step: QuestionStep) {
  const problems: string[] = [];
  if (new Set(step.options).size !== step.options.length) {
    problems.push(`Question ${step.id} lists an option twice.`);
  }
  if (step.choice === "one" && (step.min !== undefined || step.max !== undefined)) {
    problems.push(`Question ${step.id} picks one option, so it takes no min or max.`);
  }
  if (step.id === foundUsQuestion.id && !isSharedFoundUs(step)) {
    problems.push(
      `Question ${foundUsQuestion.id} is the one answer analytics accepts, as one of its shared codes. Put foundUsQuestion from @quintal/onboarding in the flow as it is.`,
    );
  }
  const { min, max } = answerLimits(step);
  if (min > max || max > step.options.length) {
    problems.push(
      `Question ${step.id} asks for ${min} to ${max} of ${step.options.length} options.`,
    );
  }
  return problems;
}

function flowProblems(steps: readonly OnboardingStep[]) {
  return [
    ...orderProblems(steps),
    ...countProblems(steps),
    ...steps.flatMap((step) => (step.kind === "question" ? questionProblems(step) : [])),
  ];
}

export const onboardingFlowSchema = z
  .strictObject({
    id: codeSchema,
    skippable: z.boolean().optional(),
    steps: z.array(onboardingStepSchema).readonly(),
  })
  .readonly()
  .superRefine((flow, context) => {
    for (const message of flowProblems(flow.steps)) context.addIssue({ code: "custom", message });
  });
export type OnboardingFlow = z.infer<typeof onboardingFlowSchema>;

export function defineOnboarding<const Flow extends OnboardingFlow>(flow: Flow): Flow {
  onboardingFlowSchema.parse(flow);
  return flow;
}

const answerProblems = ["missing", "too_few", "too_many", "unknown_option"] as const;
export type AnswerProblem = (typeof answerProblems)[number];

export function answerProblem(
  step: QuestionStep,
  picked: readonly string[],
): AnswerProblem | undefined {
  const known = picked.every((value) => step.options.includes(value));
  if (!known || new Set(picked).size !== picked.length) return "unknown_option";
  const { min, max } = answerLimits(step);
  if (picked.length === 0 && min > 0) return "missing";
  if (picked.length < min) return "too_few";
  if (picked.length > max) return "too_many";
  return undefined;
}

const onboardingAnswersSchema = z.record(codeSchema, z.array(codeSchema).readonly());
export type Answers = z.infer<typeof onboardingAnswersSchema>;

type StepIn<Flow extends OnboardingFlow> = Flow["steps"][number];
type QuestionIn<Flow extends OnboardingFlow> = Extract<StepIn<Flow>, { kind: "question" }>;

export type OnboardingAnswers<Flow extends OnboardingFlow> = {
  readonly [Question in QuestionIn<Flow> as Question["id"]]: readonly Question["options"][number][];
};

export const savedJourneySchema = z.strictObject({
  step: codeSchema,
  answers: onboardingAnswersSchema,
  method: z.enum(accountMethods).optional(),
});
export type SavedJourney = z.infer<typeof savedJourneySchema>;
