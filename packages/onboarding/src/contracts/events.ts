import { z } from "zod";
import { accountMethods, codeSchema, stepKinds, type OnboardingFlow } from "./flow.ts";

const position = z.number().int().positive();

const eventSchemas = {
  onboarding_started: z.object({ flow: codeSchema, step_count: position }),
  onboarding_step_viewed: z.object({
    flow: codeSchema,
    step: codeSchema,
    kind: z.enum(stepKinds),
    position,
    step_count: position,
  }),
  onboarding_question_answered: z.object({
    flow: codeSchema,
    step: codeSchema,
    answer: codeSchema.optional(),
  }),
  onboarding_account_completed: z.object({
    flow: codeSchema,
    step: codeSchema,
    method: z.enum(accountMethods).optional(),
  }),
  onboarding_skipped: z.object({ flow: codeSchema, step: codeSchema, position }),
  onboarding_completed: z.object({ flow: codeSchema }),
};

export function onboardingEventSchemas(flow: OnboardingFlow) {
  const reported = new Map<string, readonly string[]>();
  for (const step of flow.steps) {
    if (step.kind === "question" && step.reported) reported.set(step.id, step.options);
  }
  return {
    ...eventSchemas,
    onboarding_question_answered: eventSchemas.onboarding_question_answered.superRefine(
      ({ step, answer }, context) => {
        if (answer === undefined) return;
        const options = reported.get(step);
        if (!options) {
          context.addIssue({
            code: "custom",
            path: ["answer"],
            message: `Question ${step} isn't reported, so its answer stays on the device. Only a question with reported: true sends its code.`,
          });
        } else if (!options.includes(answer)) {
          context.addIssue({
            code: "custom",
            path: ["answer"],
            message: `${answer} isn't an option of ${step}.`,
          });
        }
      },
    ),
  };
}

export type OnboardingEventName = keyof typeof eventSchemas;
type Properties = {
  [Name in OnboardingEventName]: z.infer<(typeof eventSchemas)[Name]>;
};

export type OnboardingEvent = {
  [Name in OnboardingEventName]: { event: Name; properties: Properties[Name] };
}[OnboardingEventName];

export function onboardingEvent<Name extends OnboardingEventName>(
  event: Name,
  properties: Properties[Name],
): OnboardingEvent {
  return { event, properties: eventSchemas[event].parse(properties) } as OnboardingEvent;
}
