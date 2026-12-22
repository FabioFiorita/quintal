import type { Badge } from "@capshug/contracts";
import type {
  DoseRecord,
  EarnedBadge,
  LegacyImportReceipt,
  MedicineRecord,
  Pause,
  NamedPerson,
  ScheduleRevision,
} from "@capshug/server/domain";

export const localAccountId = "local-account";

export interface StoredRevision extends ScheduleRevision {
  readonly medicineId: string;
}

export interface StoredPause extends Pause {
  readonly medicineId: string;
}

export interface StoredMovement {
  readonly id: string;
  readonly medicineId: string;
  readonly kind: "refill" | "adjust" | "dose";
  readonly quantity: number;
  readonly priceCents: number | null;
  readonly currency: string | null;
  readonly doseId: string | null;
  readonly occurredAt: string;
}

export type StoredDose = Omit<DoseRecord, "label">;

export interface LocalTables {
  people: NamedPerson[];
  preferences: { lowStockAlerts: boolean; progressNotifications: boolean };
  medicines: MedicineRecord[];
  schedules: StoredRevision[];
  pauses: StoredPause[];
  movements: StoredMovement[];
  doses: StoredDose[];
  earned: EarnedBadge<Badge>[];
  receipt: LegacyImportReceipt | undefined;
}

export function emptyTables(): LocalTables {
  return {
    people: [],
    preferences: { lowStockAlerts: true, progressNotifications: true },
    medicines: [],
    schedules: [],
    pauses: [],
    movements: [],
    doses: [],
    earned: [],
    receipt: undefined,
  };
}

export function withLabel(tables: LocalTables, dose: StoredDose): DoseRecord {
  const label = tables.schedules.find(({ id }) => id === dose.scheduleId)?.label ?? null;
  return { ...dose, label };
}

export function selfOf(tables: LocalTables) {
  return tables.people.find(({ isSelf }) => isSelf);
}

export function medicinesOf(tables: LocalTables, personId: string | undefined) {
  return tables.medicines.filter((medicine) => !personId || medicine.personId === personId);
}

export function isTakenBySelf(tables: LocalTables) {
  const own = new Set(medicinesOf(tables, selfOf(tables)?.id).map(({ id }) => id));
  return ({ medicineId }: { medicineId: string }) => own.has(medicineId);
}

export function countNonArchived(tables: LocalTables) {
  return tables.medicines.filter(({ status }) => status !== "archived").length;
}
