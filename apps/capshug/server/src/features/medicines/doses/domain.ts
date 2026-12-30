import type { MedicineActivity } from "@capshug/contracts";
import type { MedicinesContext } from "../domain.ts";
import type { DoseRecord, PlannedDose, TodaysMove } from "./plan.pure.ts";

export {
  deleteDoses,
  doseMovement,
  editDose,
  skipDoses,
  snoozeDoses,
  takeAsNeeded,
  takeDoses,
  undoDoses,
} from "./actions.pure.ts";
export { followUpAt } from "./notify.pure.ts";
export { missedAfter, type DoseRecord } from "./plan.pure.ts";
export { createDosesContext, planAhead } from "./planning.pure.ts";
export { readHistory, readMedicineActivity, readToday, readUpcoming } from "./reading.pure.ts";
export { doseState } from "./status.pure.ts";

export type DoseWrite =
  | { kind: "take"; dose: DoseRecord; takenAt: string; movementId: string; quantity: number }
  | { kind: "skip"; dose: DoseRecord }
  | { kind: "snooze"; dose: DoseRecord; until: string }
  | { kind: "undo"; dose: DoseRecord; nextNotifyAt: string | null }
  | { kind: "remove"; dose: DoseRecord }
  | {
      kind: "edit";
      dose: DoseRecord;
      status: DoseRecord["status"];
      takenAt: string | null;
      amount: number;
      dueAt: string;
      localDue: string;
      movementId: string;
      quantity: number;
    };

export interface PlanChanges {
  medicineId: string;
  insert: PlannedDose[];
  remove: string[];
}

export type TakenDose = Pick<DoseRecord, "source" | "dueAt"> & { takenAt: string };

export interface DoseStore {
  applyPlan(changes: PlanChanges[], now: string): Promise<void>;
  moveToday(medicineId: string, changes: TodaysMove, now: string): Promise<void>;
  dosesById(accountId: string, ids: string[]): Promise<DoseRecord[]>;
  dosesDue(
    accountId: string,
    from: string,
    until: string,
    personId?: string,
  ): Promise<DoseRecord[]>;
  recentDoses(medicineId: string, now: string, limit: number): Promise<DoseRecord[]>;
  endedPauses(medicineId: string, now: string, limit: number): Promise<MedicineActivity["pauses"]>;
  movementOf(doseId: string): Promise<number | undefined>;
  doseAccount(doseId: string): Promise<string | undefined>;
  resolve(writes: DoseWrite[], now: string): Promise<string[]>;
  insertAsNeeded(
    dose: DoseRecord,
    movementId: string,
    quantity: number,
    now: string,
  ): Promise<void>;
  takenDoses(accountId: string): Promise<TakenDose[]>;
  historyImportedAt(accountId: string): Promise<string | undefined>;
  recordMissed(now: string, scope: { accountId: string } | { limit: number }): Promise<void>;
}

export interface DosesContext extends MedicinesContext {
  doses: DoseStore;
}
