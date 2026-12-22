import type { ReportQuery } from "@capshug/contracts";

export const reportsKey = ["capshug", "report"] as const;

export const rhythmKey = [...reportsKey, "rhythm"] as const;

export function personRhythmKey(personId: string) {
  return [...rhythmKey, "person", personId] as const;
}

export const rhythmProfileKey = [...rhythmKey, "profile"] as const;

export function rhythmMonthKey(month: string) {
  return [...rhythmKey, "month", month] as const;
}

export function reportKey(query: ReportQuery) {
  return [...reportsKey, query.period, query.medicineId ?? null, query.personId ?? null] as const;
}
