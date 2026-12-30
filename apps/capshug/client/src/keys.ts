import type { ReportQuery } from "@capshug/contracts";
import { retryTransient } from "@quintal/api/client";

export const medicinesKey = ["capshug", "medicines"] as const;

export const medicineInfoKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "info"] as const;

export const medicineActivityKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "activity"] as const;

export const catalogMedicinesKey = (name: string, region: string) =>
  ["capshug", "catalog-medicines", region, name] as const;

export const medicineChange = { mutationKey: ["capshug", "medicine-change"] } as const;
export const createMedicineChange = {
  mutationKey: [...medicineChange.mutationKey, "create"],
} as const;

export const deleteMedicineChange = {
  mutationKey: [...medicineChange.mutationKey, "delete"],
} as const;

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

export const historiesKey = ["capshug", "history"] as const;

export function historyKey(date: string) {
  return [...historiesKey, date] as const;
}

export const peopleKey = ["capshug", "people"] as const;

export const personChange = {
  mutationKey: ["capshug", "person-change"],
  scope: doseChange.scope,
} as const;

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

export const achievementsKey = ["capshug", "achievements"] as const;

export const deviceChange = {
  mutationKey: ["capshug", "device-change"],
  scope: { id: "capshug-device-change" },
} as const;

export const legacyImportKey = ["capshug", "imports", "legacy"] as const;
