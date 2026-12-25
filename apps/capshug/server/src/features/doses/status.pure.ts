import type { DoseState } from "@capshug/contracts";
import { doseWindows } from "@capshug/contracts/rules";
import type { DoseRecord } from "./plan.pure.ts";

const minute = 60_000;

function minutesBetween(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / minute;
}

export function isMissedBy(dose: DoseRecord, now: string) {
  return dose.status === "pending" && dose.missedAfter !== null && dose.missedAfter <= now;
}

export function doseState(dose: DoseRecord, now: string): DoseState {
  if (dose.status !== "pending") return dose.status;
  if (isMissedBy(dose, now)) return "missed";
  return minutesBetween(dose.dueAt, now) > doseWindows.lateAfterMinutes ? "late" : "pending";
}
