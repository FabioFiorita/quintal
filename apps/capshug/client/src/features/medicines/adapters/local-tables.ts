import type { Badge } from "@capshug/contracts";
import type {
  DoseRecord,
  EarnedBadge,
  LegacyImportReceipt,
  MedicineRecord,
  Pause,
  Person,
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
  person: Person | undefined;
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
    person: undefined,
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

export function countNonArchived(tables: LocalTables) {
  return tables.medicines.filter(({ status }) => status !== "archived").length;
}
