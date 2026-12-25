import { retryTransient } from "@quintal/api/client";

export const daysKey = ["capshug", "day"] as const;

export function dayKey(date: string) {
  return [...daysKey, date] as const;
}

export const doseChange = {
  mutationKey: ["capshug", "dose-change"],
  scope: { id: "capshug-dose-change" },
} as const;

const recorded = <const Name extends string>(name: Name) =>
  ({
    mutationKey: [...doseChange.mutationKey, name],
    scope: doseChange.scope,
    retry: retryTransient,
  }) as const;

export const takeDosesChange = recorded("take");
export const takeAsNeededChange = recorded("as-needed");
export const snoozeDosesChange = recorded("snooze");
export const skipDosesChange = recorded("skip");
export const undoDosesChange = recorded("undo");
