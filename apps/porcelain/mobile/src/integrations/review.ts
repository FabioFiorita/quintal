import type { ReviewRule } from "@quintal/integrations/review";

export const reviewRule = { minDistinctDays: 7 } as const satisfies ReviewRule;
