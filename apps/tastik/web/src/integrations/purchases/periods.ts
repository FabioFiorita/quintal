export const planPeriods = ["yearly", "monthly", "weekly"] as const;
export type PlanPeriod = (typeof planPeriods)[number];
