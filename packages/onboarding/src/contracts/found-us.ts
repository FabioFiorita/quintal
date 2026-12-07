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
  reported: true,
} as const satisfies QuestionStep;
