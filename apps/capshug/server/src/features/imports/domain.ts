import { doseMovement, type DosesContext } from "../doses/domain.ts";
import { missedAfter, type DoseRecord } from "../doses/plan.pure.ts";
import {
  MedicinesError,
  reviseSchedules,
  type AlertKind,
  type DoseUnit,
  type MedicineColor,
  type MedicineForm,
  type MedicineRecord,
  type MedicineStatus,
  type Pause,
  type Person,
  type ScheduleInput,
  type ScheduleRevision,
} from "../medicines/domain.ts";
import { localDateOf, localDueOf, startOfDay } from "../medicines/occurrences.pure.ts";

export type LegacySourceVersion = "4.x" | "5.x";

export interface LegacyImportReceipt {
  importedAt: string;
  sourceVersion: LegacySourceVersion;
  medicinesCount: number;
  schedulesCount: number;
  dosesCount: number;
  refillsCount: number;
  badgesCount: number;
}

export interface PlannedDose {
  scheduleId: string | null;
  dueAt: string;
  amount: number;
  status: "taken" | "skipped" | "missed";
  takenAt: string | null;
}

export interface PlannedRefill {
  quantity: number;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export interface PlannedMedicine {
  name: string;
  activeIngredient: string | null;
  strength: string | null;
  form: MedicineForm;
  unit: DoseUnit;
  color: MedicineColor;
  notes: string;
  alert: AlertKind;
  lowStockDays: number;
  catalogCode: string | null;
  status: MedicineStatus;
  pausedUntil: string | null;
  courseEndsAt: string | null;
  courseEndsAtStock: number | null;
  stock: number | null;
  schedules: ScheduleInput[];
  doses: PlannedDose[];
  refills: PlannedRefill[];
  createdAt: string;
}

export interface LegacyImportPlan<Badge extends string> {
  sourceVersion: LegacySourceVersion;
  timeZone: string | undefined;
  medicines: PlannedMedicine[];
  badges: { badge: Badge; earnedAt: string }[];
}

export type ImportedDose = Omit<DoseRecord, "label">;

export interface ImportedMovement {
  id: string;
  kind: "refill" | "adjust" | "dose";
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

export interface ImportStore<Badge extends string> {
  receipt(accountId: string): Promise<LegacyImportReceipt | undefined>;
  saveImport(
    accountId: string,
    receipt: LegacyImportReceipt,
    medicines: ImportedMedicine[],
    badges: { badge: Badge; earnedAt: string }[],
  ): Promise<"saved" | "already_imported">;
}

export interface ImportsContext<Badge extends string> extends DosesContext {
  imports: ImportStore<Badge>;
}

const thousandths = (value: number) => Math.round(value * 1000) / 1000;

function pauseOf(context: DosesContext, planned: PlannedMedicine, since: string, now: string) {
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
  planned: PlannedMedicine,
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
  planned: PlannedMedicine,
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
    planned.stock === null ? 0 : thousandths(Math.max(planned.stock - added + taken, 0));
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
      running = thousandths(running + refill.quantity);
      movements.push({ id: context.newId(), kind: "refill", doseId: null, ...refill });
      continue;
    }
    const quantity = doseMovement(planned.stock === null ? null : running, dose.amount);
    running = thousandths(running + quantity);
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
  const closing = thousandths((planned.stock ?? 0) - running);
  if (closing !== 0) adjust(closing, now);
  return movements;
}

function importedMedicine(
  context: DosesContext,
  person: Person,
  planned: PlannedMedicine,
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

async function selfPerson(context: DosesContext, timeZone: string | undefined) {
  const { store, accountId } = context;
  const existing = await store.selfPerson(accountId);
  if (existing) return existing;
  if (timeZone === undefined) throw new MedicinesError("time_zone_required");
  await store.insertSelfPerson({ id: context.newId(), accountId, timeZone }, context.now());
  const made = await store.selfPerson(accountId);
  if (!made) throw new MedicinesError("time_zone_required");
  return made;
}

export async function legacyImportReceipt<Badge extends string>(context: ImportsContext<Badge>) {
  return (await context.imports.receipt(context.accountId)) ?? null;
}

async function firstReceipt<Badge extends string>(context: ImportsContext<Badge>) {
  const receipt = await context.imports.receipt(context.accountId);
  if (!receipt) throw new Error("The account's legacy import receipt is missing.");
  return { ...receipt, alreadyImported: true };
}

export async function importLegacy<Badge extends string>(
  context: ImportsContext<Badge>,
  plan: LegacyImportPlan<Badge>,
) {
  const { store, imports, accountId, rules } = context;
  if (await imports.receipt(accountId)) return firstReceipt(context);
  const owned = await store.countMedicines(accountId);
  if (owned + plan.medicines.length > rules.limits.medicinesPerAccount) {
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
