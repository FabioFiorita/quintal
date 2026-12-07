import type { QuestionStep } from "./flow.ts";

export const foundUsQuestion = {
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
} as const satisfies QuestionStep;

export type FoundUs = (typeof foundUsQuestion.options)[number];

export function isFoundUs(code: string | undefined): code is FoundUs {
  return foundUsQuestion.options.some((option) => option === code);
}

export function isSharedFoundUs(step: QuestionStep) {
  return (
    step.choice === foundUsQuestion.choice &&
    step.min === undefined &&
    step.max === undefined &&
    step.options.length === foundUsQuestion.options.length &&
    step.options.every((option, index) => option === foundUsQuestion.options[index])
  );
}
