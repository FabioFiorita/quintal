import type { DoseState } from "@capshug/contracts";
import { openDoseState } from "@capshug/contracts/rules";
import type { DoseRecord } from "./plan.pure.ts";

export function doseState(dose: DoseRecord, now: string): DoseState {
  if (dose.status !== "pending") return dose.status;
  return openDoseState({ ...dose, missedAt: dose.missedAfter }, now);
}

export function isMissedBy(dose: DoseRecord, now: string) {
  return dose.status === "pending" && doseState(dose, now) === "missed";
}
