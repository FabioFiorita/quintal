import { toThousandths } from "@quintal/api/contracts/rules";
import type {
  LegacyImportPlan,
  LegacyImportReceipt,
  LegacyMedicine,
  StockMovementKind,
} from "@capshug/contracts";
import { doseMovement, type DosesContext } from "../doses/domain.ts";
import { missedAfter, type DoseRecord } from "../doses/plan.pure.ts";
import {
  boxSizeStartingAt,
  MedicinesError,
  reviseSchedules,
  selfPerson,
  type MedicineRecord,
  type OwnedPerson,
  type Pause,
  type ScheduleRevision,
} from "../medicines/domain.ts";
import { localDateOf, localDueOf, startOfDay } from "../medicines/occurrences.pure.ts";

export type ImportedDose = Omit<DoseRecord, "label">;

export interface ImportedMovement {
  id: string;
  kind: StockMovementKind;
  quantity: number;
  doseId: string | null;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export interface ImportedMedicine {
  medicine: MedicineRecord;
  schedules: ScheduleRevision[];
  pause: Pause | null;
  doses: ImportedDose[];
  movements: ImportedMovement[];
}

export interface ImportStore {
  receipt(accountId: string): Promise<LegacyImportReceipt | undefined>;
  saveImport(
    accountId: string,
    receipt: LegacyImportReceipt,
    medicines: ImportedMedicine[],
    badges: LegacyImportPlan["badges"],
  ): Promise<"saved" | "already_imported">;
}

export interface ImportsContext extends DosesContext {
  imports: ImportStore;
}

function pauseOf(context: DosesContext, planned: LegacyMedicine, since: string, now: string) {
  if (planned.status === "archived") {
    const pause = { id: context.newId(), startsAt: since, endsAt: null };
    return { status: "archived" as const, pause };
  }
  if (planned.status === "paused" && (planned.pausedUntil === null || planned.pausedUntil > now)) {
    const pause = { id: context.newId(), startsAt: since, endsAt: planned.pausedUntil };
    return { status: "paused" as const, pause };
  }
  return { status: "active" as const, pause: null };
}

function importedDoses(
  context: DosesContext,
  medicineId: string,
  planned: LegacyMedicine,
  revisions: Map<string, ScheduleRevision>,
  timeZone: string,
): ImportedDose[] {
  const slots = new Set<string>();
  const doses: ImportedDose[] = [];
  for (const dose of planned.doses) {
    const base = {
      id: context.newId(),
      medicineId,
      amount: dose.amount,
      status: dose.status,
      takenAt: dose.takenAt,
      snoozedUntil: null,
      version: 1,
    };
    const revision = dose.scheduleId === null ? undefined : revisions.get(dose.scheduleId);
    if (revision === undefined || revision.rule.kind === "as_needed") {
      if (dose.takenAt === null) continue;
      doses.push({
        ...base,
        scheduleId: null,
        seriesId: null,
        localDue: localDueOf(dose.takenAt, timeZone),
        dueAt: dose.takenAt,
        source: "as_needed",
        missedAfter: null,
      });
      continue;
    }
    const localDue = localDueOf(dose.dueAt, timeZone);
    const slot = `${revision.seriesId}#${localDue}`;
    if (slots.has(slot)) continue;
    slots.add(slot);
    doses.push({
      ...base,
      scheduleId: revision.id,
      seriesId: revision.seriesId,
      localDue,
      dueAt: dose.dueAt,
      source: "schedule",
      missedAfter: missedAfter(revision.rule, timeZone, dose.dueAt),
    });
  }
  return doses;
}

function stockMovements(
  context: DosesContext,
  planned: LegacyMedicine,
  doses: ImportedDose[],
  now: string,
): ImportedMovement[] {
  const events = [
    ...planned.refills.map((refill) => ({ at: refill.occurredAt, refill, dose: null })),
    ...doses.flatMap((dose) =>
      dose.takenAt === null ? [] : [{ at: dose.takenAt, refill: null, dose }],
    ),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const added = planned.refills.reduce((total, { quantity }) => total + quantity, 0);
  const taken = doses.reduce(
    (total, dose) => total + (dose.status === "taken" ? dose.amount : 0),
    0,
  );
  const opening =
    planned.stock === null ? 0 : toThousandths(Math.max(planned.stock - added + taken, 0));
  const movements: ImportedMovement[] = [];
  const adjust = (quantity: number, occurredAt: string) =>
    movements.push({
      id: context.newId(),
      kind: "adjust",
      quantity,
      doseId: null,
      priceCents: null,
      currency: null,
      occurredAt,
    });
  const firstAt = [planned.createdAt, ...events.map(({ at }) => at)].sort()[0]!;
  if (opening > 0) adjust(opening, firstAt);
  let running = opening;
  for (const { at, refill, dose } of events) {
    if (refill) {
      running = toThousandths(running + refill.quantity);
      movements.push({ id: context.newId(), kind: "refill", doseId: null, ...refill });
      continue;
    }
    const quantity = doseMovement(planned.stock === null ? null : running, dose.amount);
    running = toThousandths(running + quantity);
    movements.push({
      id: context.newId(),
      kind: "dose",
      quantity,
      doseId: dose.id,
      priceCents: null,
      currency: null,
      occurredAt: at,
    });
  }
  const closing = toThousandths((planned.stock ?? 0) - running);
  if (closing !== 0) adjust(closing, now);
  return movements;
}

function importedMedicine(
  context: DosesContext,
  person: OwnedPerson,
  planned: LegacyMedicine,
  now: string,
): ImportedMedicine {
  const medicineId = context.newId();
  const startOfToday = startOfDay(localDateOf(now, person.timeZone), person.timeZone);
  const { status, pause } = pauseOf(context, planned, startOfToday, now);
  const seriesIds = new Map(planned.schedules.map(({ id }) => [id, context.newId()]));
  const { started } = reviseSchedules(
    [],
    planned.schedules.map((schedule) => ({ ...schedule, id: seriesIds.get(schedule.id)! })),
    startOfToday,
    () => context.newId(),
  );
  const revisions = new Map(
    planned.schedules.map(({ id }) => [
      id,
      started.find(({ seriesId }) => seriesId === seriesIds.get(id))!,
    ]),
  );
  const doses = importedDoses(context, medicineId, planned, revisions, person.timeZone);
  const medicine: MedicineRecord = {
    id: medicineId,
    personId: person.id,
    name: planned.name,
    activeIngredient: planned.activeIngredient,
    strength: planned.strength,
    form: planned.form,
    unit: planned.unit,
    color: planned.color,
    notes: planned.notes,
    status,
    alert: planned.alert,
    lowStockDays: planned.lowStockDays,
    countsStock: planned.stock !== null,
    boxSize: boxSizeStartingAt(planned.stock),
    courseEndsAt: planned.courseEndsAt,
    courseEndsAtStock: planned.courseEndsAtStock,
    catalogCode: planned.catalogCode,
    createdVia: "manual",
    version: 1,
    createdAt: planned.createdAt < now ? planned.createdAt : now,
    updatedAt: now,
  };
  return {
    medicine,
    schedules: started,
    pause,
    doses,
    movements: stockMovements(context, planned, doses, now),
  };
}

export async function legacyImportReceipt(context: ImportsContext) {
  return (await context.imports.receipt(context.accountId)) ?? null;
}

async function firstReceipt(context: ImportsContext) {
  const receipt = await context.imports.receipt(context.accountId);
  if (!receipt) throw new Error("The account's legacy import receipt is missing.");
  return { ...receipt, alreadyImported: true };
}

export async function importLegacy(context: ImportsContext, plan: LegacyImportPlan) {
  const { store, imports, accountId, limits } = context;
  if (await imports.receipt(accountId)) return firstReceipt(context);
  const owned = await store.countMedicines(accountId);
  if (owned + plan.medicines.length > limits.medicinesPerAccount) {
    throw new MedicinesError("medicine_limit_reached");
  }
  const person = await selfPerson(context, plan.timeZone);
  const now = context.now();
  const medicines = plan.medicines.map((planned) =>
    importedMedicine(context, person, planned, now),
  );
  const count = (of: (imported: ImportedMedicine) => number) =>
    medicines.reduce((total, imported) => total + of(imported), 0);
  const receipt: LegacyImportReceipt = {
    importedAt: now,
    sourceVersion: plan.sourceVersion,
    medicinesCount: medicines.length,
    schedulesCount: count(({ schedules }) => schedules.length),
    dosesCount: count(({ doses }) => doses.length),
    refillsCount: count(
      ({ movements }) => movements.filter(({ kind }) => kind === "refill").length,
    ),
    badgesCount: plan.badges.length,
  };
  if (
    (await imports.saveImport(accountId, receipt, medicines, plan.badges)) === "already_imported"
  ) {
    return firstReceipt(context);
  }
  await context.syncDoses(medicines.map(({ medicine }) => medicine.id));
  return { ...receipt, alreadyImported: false };
}
