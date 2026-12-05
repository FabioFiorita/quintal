import { z } from "zod";

export const stepKinds = ["promise", "demo", "question", "progress", "reveal", "paywall"] as const;
export type StepKind = (typeof stepKinds)[number];

export const codeSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "Use a snake_case code, like first_list.");

const plainStep = <Kind extends "promise" | "demo" | "reveal" | "paywall">(kind: Kind) =>
  z.strictObject({ kind: z.literal(kind), id: codeSchema }).readonly();

export const questionStepSchema = z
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

export const progressStepSchema = z
  .strictObject({
    kind: z.literal("progress"),
    id: codeSchema,
    milliseconds: z.number().int().positive().max(10_000),
  })
  .readonly();
export type ProgressStep = z.infer<typeof progressStepSchema>;

export const onboardingStepSchema = z.discriminatedUnion("kind", [
  plainStep("promise"),
  plainStep("demo"),
  questionStepSchema,
  progressStepSchema,
  plainStep("reveal"),
  plainStep("paywall"),
]);
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;

export function answerLimits(step: QuestionStep) {
  if (step.choice === "one") return { min: 1, max: 1 };
  return { min: step.min ?? 1, max: step.max ?? step.options.length };
}

function flowProblems(steps: readonly OnboardingStep[]) {
  const problems: string[] = [];
  const ids = steps.map((step) => step.id);
  for (const id of new Set(ids)) {
    if (ids.indexOf(id) !== ids.lastIndexOf(id)) problems.push(`Step ${id} appears twice.`);
  }
  steps.forEach((step, index) => {
    const before = steps[index - 1];
    if (before && stepKinds.indexOf(before.kind) > stepKinds.indexOf(step.kind)) {
      problems.push(
        `Step ${step.id} (${step.kind}) comes after ${before.id} (${before.kind}). Keep the order ${stepKinds.join(" → ")}.`,
      );
    }
  });
  for (const kind of stepKinds) {
    const count = steps.filter((step) => step.kind === kind).length;
    if (kind === "question" && count === 0) problems.push("Ask at least one question.");
    if (kind !== "question" && count > 1) problems.push(`Use one ${kind} step, not ${count}.`);
  }
  if (steps.at(-1)?.kind !== "paywall") problems.push("End with the paywall step.");
  for (const step of steps) {
    if (step.kind !== "question") continue;
    if (new Set(step.options).size !== step.options.length) {
      problems.push(`Question ${step.id} lists an option twice.`);
    }
    if (step.choice === "one" && (step.min !== undefined || step.max !== undefined)) {
      problems.push(`Question ${step.id} picks one option, so it takes no min or max.`);
    }
    const { min, max } = answerLimits(step);
    if (min > max || max > step.options.length) {
      problems.push(
        `Question ${step.id} asks for ${min} to ${max} of ${step.options.length} options.`,
      );
    }
  }
  return problems;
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

export const answerProblems = ["missing", "too_few", "too_many", "unknown_option"] as const;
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

export const onboardingAnswersSchema = z.record(codeSchema, z.array(codeSchema).readonly());
export type Answers = z.infer<typeof onboardingAnswersSchema>;

type StepIn<Flow extends OnboardingFlow> = Flow["steps"][number];
type QuestionIn<Flow extends OnboardingFlow> = Extract<StepIn<Flow>, { kind: "question" }>;

export type OnboardingAnswers<Flow extends OnboardingFlow> = {
  readonly [Question in QuestionIn<Flow> as Question["id"]]: readonly Question["options"][number][];
};
