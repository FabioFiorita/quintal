export const planPeriods = ["yearly", "monthly"] as const;
export type PlanPeriod = (typeof planPeriods)[number];
