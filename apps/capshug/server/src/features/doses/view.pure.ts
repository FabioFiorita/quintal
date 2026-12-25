import type { Dose } from "@capshug/contracts";
import { doseTiming } from "@capshug/contracts/rules";
import { isFinished, pauseInForce, type MedicineState } from "../medicines/domain.ts";
import type { DoseRecord } from "./plan.pure.ts";
import { doseState } from "./status.pure.ts";

export function doseOf(record: DoseRecord, now: string): Dose {
  return {
    id: record.id,
    medicineId: record.medicineId,
    scheduleId: record.seriesId,
    label: record.label,
    localDue: record.localDue,
    dueAt: record.dueAt,
    amount: record.amount,
    status: doseState(record, now),
    missedAt: record.missedAfter,
    takenAt: record.takenAt,
    timing: doseTiming(record, record.status === "taken" ? record.takenAt : null),
    snoozedUntil: record.snoozedUntil,
    source: record.source,
    version: record.version,
  };
}

export function takingRefused(state: MedicineState, now: string) {
  if (state.medicine.status === "archived") return "medicine_archived" as const;
  if (pauseInForce(state.pauses[0] ?? null, now)) return "medicine_paused" as const;
  if (isFinished(state, now)) return "medicine_finished" as const;
  return null;
}
