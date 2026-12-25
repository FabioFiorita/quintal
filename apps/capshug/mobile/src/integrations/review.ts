import type { ReviewRule } from "@quintal/integrations/review";

export const reviewRule = { minDaysSinceFirstAction: 7 } as const satisfies ReviewRule;
