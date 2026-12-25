import type { DoseSource, ScheduleKind } from "../medicines/values.pure.ts";

export const doseStates = ["pending", "late", "missed", "taken", "skipped"] as const;
export const doseTimings = ["early", "on_time", "late"] as const;

export type DoseState = (typeof doseStates)[number];
export type DoseTiming = (typeof doseTimings)[number];

export const doseWindows = {
  lateAfterMinutes: 30,
  earlyBeforeMinutes: 30,
} as const;

const minute = 60_000;
const veryLateShare = 0.9;

export function takeWindow(
  dose: { readonly dueAt: string; readonly missedAt: string | null },
  nextDoseAt: string | null,
  scheduleKind?: ScheduleKind,
) {
  const due = Date.parse(dose.dueAt);
  const from = due - doseWindows.earlyBeforeMinutes * minute;
  if (scheduleKind === "after_last" || dose.missedAt === null || nextDoseAt === null)
    return { from, until: null };
  const next = Date.parse(nextDoseAt) > due ? nextDoseAt : dose.missedAt;
  const gap = Date.parse(next) - due;
  return gap > 0
    ? { from, until: due + gap * veryLateShare, nextDoseAt: next }
    : { from, until: null };
}

export function doseTiming(
  dose: { readonly source: DoseSource; readonly dueAt: string },
  takenAt: string | null,
): DoseTiming | null {
  if (takenAt === null || dose.source !== "schedule") return null;
  const minutesLate = (Date.parse(takenAt) - Date.parse(dose.dueAt)) / minute;
  if (minutesLate < -doseWindows.earlyBeforeMinutes) return "early";
  return minutesLate > doseWindows.lateAfterMinutes ? "late" : "on_time";
}

export function openDoseState(
  dose: Parameters<typeof doseTiming>[0] & { readonly missedAt: string | null },
  now: string,
) {
  if (dose.missedAt !== null && Date.parse(dose.missedAt) <= Date.parse(now)) return "missed";
  return doseTiming(dose, now) === "late" ? "late" : "pending";
}

export function deleteReopens(
  dose: { readonly source: DoseSource; readonly localDue: string },
  today: string,
) {
  return dose.source === "schedule" && dose.localDue.slice(0, 10) >= today;
}
