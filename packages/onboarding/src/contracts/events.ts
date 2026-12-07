import { z } from "zod";
import { accountMethods, codeSchema, stepKinds } from "./flow.ts";
import { foundUsQuestion } from "./found-us.ts";

const position = z.number().int().positive();

export const onboardingEventSchemas = {
  onboarding_started: z.object({ flow: codeSchema, step_count: position }),
  onboarding_step_viewed: z.object({
    flow: codeSchema,
    step: codeSchema,
    kind: z.enum(stepKinds),
    position,
    step_count: position,
  }),
  onboarding_question_answered: z
    .object({
      flow: codeSchema,
      step: codeSchema,
      answer: z.enum(foundUsQuestion.options).optional(),
    })
    .refine(({ step, answer }) => answer === undefined || step === foundUsQuestion.id, {
      path: ["answer"],
      message: `Only ${foundUsQuestion.id} sends its answer to analytics; every other answer stays on the device.`,
    }),
  onboarding_account_completed: z.object({
    flow: codeSchema,
    step: codeSchema,
    method: z.enum(accountMethods).optional(),
  }),
  onboarding_skipped: z.object({ flow: codeSchema, step: codeSchema, position }),
  onboarding_completed: z.object({ flow: codeSchema }),
};

export type OnboardingEventName = keyof typeof onboardingEventSchemas;
type Properties = {
  [Name in OnboardingEventName]: z.infer<(typeof onboardingEventSchemas)[Name]>;
};

export type OnboardingEvent = {
  [Name in OnboardingEventName]: { event: Name; properties: Properties[Name] };
}[OnboardingEventName];

export function onboardingEvent<Name extends OnboardingEventName>(
  event: Name,
  properties: Properties[Name],
): OnboardingEvent {
  return { event, properties: onboardingEventSchemas[event].parse(properties) } as OnboardingEvent;
}
