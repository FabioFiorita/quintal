import { retryTransient } from "@quintal/api/client";

export const daysKey = ["capshug", "day"] as const;

export function dayKey(date: string) {
  return [...daysKey, date] as const;
}

export const doseChange = {
  mutationKey: ["capshug", "dose-change"],
  scope: { id: "capshug-dose-change" },
} as const;

export const takeDosesChange = {
  mutationKey: [...doseChange.mutationKey, "take"],
  scope: doseChange.scope,
  retry: retryTransient,
} as const;

export const takeAsNeededChange = {
  mutationKey: [...doseChange.mutationKey, "as-needed"],
  scope: doseChange.scope,
  retry: retryTransient,
} as const;

export const snoozeDosesChange = {
  mutationKey: [...doseChange.mutationKey, "snooze"],
  scope: doseChange.scope,
  retry: retryTransient,
} as const;

export const skipDosesChange = {
  mutationKey: [...doseChange.mutationKey, "skip"],
  scope: doseChange.scope,
  retry: retryTransient,
} as const;

export const undoDosesChange = {
  mutationKey: [...doseChange.mutationKey, "undo"],
  scope: doseChange.scope,
  retry: retryTransient,
} as const;
