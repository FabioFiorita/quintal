import { useSavedChanges } from "@quintal/ui/hooks/use-saved-changes";
import type { MutationKey } from "@tanstack/react-query";
import { reviewWorkEventSchemas, type ReviewWork } from "../events.ts";
import { prefix } from "../product.ts";

const reviewWork = Object.keys(reviewWorkEventSchemas) as ReviewWork[];

export const workKey = (work: ReviewWork, id: string) => [prefix, work, id] as const;

function workOf(mutationKey: MutationKey | undefined) {
  return reviewWork.find((work) => mutationKey?.[1] === work);
}

export const finishesReview = (mutationKey: MutationKey | undefined) =>
  workOf(mutationKey) === "review_approved";

export const waitsForAgent = (mutationKey: MutationKey | undefined) => {
  const work = workOf(mutationKey);
  return work === "review_asked" || work === "comment_sent";
};

interface WorkAnalytics {
  record(event: ReviewWork, properties: Record<string, never>): void;
}

export function RecordReviewWork({ analytics }: { analytics: WorkAnalytics }) {
  useSavedChanges((mutationKey) => {
    const work = workOf(mutationKey);
    if (work) analytics.record(work, {});
  });
  return null;
}
