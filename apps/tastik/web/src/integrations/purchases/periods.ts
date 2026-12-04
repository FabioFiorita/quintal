export const planPeriods = ["yearly", "weekly"] as const;
export type PlanPeriod = (typeof planPeriods)[number];
