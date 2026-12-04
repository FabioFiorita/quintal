import type { DoseRecord } from "./plan.pure.ts";

export type DoseState = "pending" | "late" | "missed" | "taken" | "skipped";
export type DoseTiming = "early" | "on_time" | "late";

export interface DoseWindows {
  lateAfterMinutes: number;
  earlyBeforeMinutes: number;
}

const minute = 60_000;

function minutesBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / minute;
}

export function isMissedBy(dose: DoseRecord, now: string) {
  return dose.status === "pending" && dose.missedAfter !== null && dose.missedAfter <= now;
}

export function doseState(dose: DoseRecord, now: string, windows: DoseWindows): DoseState {
  if (dose.status !== "pending") return dose.status;
  if (isMissedBy(dose, now)) return "missed";
  return minutesBetween(dose.dueAt, now) > windows.lateAfterMinutes ? "late" : "pending";
}

export function doseTiming(dose: DoseRecord, windows: DoseWindows): DoseTiming | null {
  if (dose.status !== "taken" || dose.takenAt === null || dose.source !== "schedule") return null;
  const minutesLate = minutesBetween(dose.dueAt, dose.takenAt);
  if (minutesLate < -windows.earlyBeforeMinutes) return "early";
  return minutesLate > windows.lateAfterMinutes ? "late" : "on_time";
}
