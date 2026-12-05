import {
  createReviewPrompt,
  type ReviewRule,
  type ReviewStorage,
  type StoreReview,
} from "@quintal/integrations/review";

export const capshugReviewRule = { minDaysSinceFirstAction: 7 } as const satisfies ReviewRule;

export function startReviewPrompt(
  review: StoreReview,
  storage: ReviewStorage,
  now: () => Date = () => new Date(),
) {
  return createReviewPrompt({ review, storage, rule: capshugReviewRule, now });
}
