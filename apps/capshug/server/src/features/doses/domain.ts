import type { Medicine, MedicinesContext, Refill } from "../medicines/domain.ts";
import type { DoseRecord, PlannedDose, TodaysMove } from "./plan.pure.ts";
import type { DoseState, DoseTiming } from "./status.pure.ts";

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
export { createDosesContext, planAhead } from "./planning.pure.ts";
export { readHistory, readMedicineActivity, readToday, readUpcoming } from "./reading.pure.ts";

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
  endedPauses(medicineId: string, now: string, limit: number): Promise<EndedPause[]>;
  movementOf(doseId: string): Promise<number | undefined>;
  doseAccount(doseId: string): Promise<string | undefined>;
  resolve(writes: DoseWrite[], now: string): Promise<string[]>;
  insertAsNeeded(
    dose: DoseRecord,
    movementId: string,
    quantity: number,
    now: string,
  ): Promise<void>;
  historyImportedAt(accountId: string): Promise<string | undefined>;
  recordMissed(now: string, scope: { accountId: string } | { limit: number }): Promise<void>;
}

export interface DosesContext extends MedicinesContext {
  doses: DoseStore;
}

export interface Dose {
  id: string;
  medicineId: string;
  scheduleId: string | null;
  label: string | null;
  localDue: string;
  dueAt: string;
  amount: number;
  status: DoseState;
  missedAt: string | null;
  takenAt: string | null;
  timing: DoseTiming | null;
  snoozedUntil: string | null;
  source: DoseRecord["source"];
  version: number;
}

export interface Today {
  date: string;
  timeZone: string | null;
  groups: { dueAt: string; time: string; doses: Dose[] }[];
  missed: Dose[];
  done: Dose[];
  left: number;
}

export interface History {
  date: string;
  timeZone: string | null;
  doses: Dose[];
  refills: Refill[];
}

interface EndedPause {
  startsAt: string;
  endsAt: string;
}

export interface MedicineActivity {
  doses: Dose[];
  refills: Refill[];
  pauses: EndedPause[];
}

export interface DoseChanges {
  applied?: string[];
  doses: Dose[];
  medicines: Medicine[];
}
