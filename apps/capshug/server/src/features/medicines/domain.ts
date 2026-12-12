import type { MedicineCatalog } from "../../integrations/catalog/catalog.pure.ts";
import { planAheadDays, planDoses, type DoseRecord, type PlanInput } from "../doses/plan.pure.ts";
import type { DoseTiming, DoseWindows } from "../doses/status.pure.ts";
import {
  addDays,
  dayNumber,
  localDateOf,
  localDay,
  nextOccurrence,
  startOfDay,
  type DoseTime,
  type RepeatUnit,
  type ScheduleRule,
} from "./occurrences.pure.ts";

export type MedicineForm =
  | "capsule"
  | "pill"
  | "liquid"
  | "injection"
  | "inhaler"
  | "patch"
  | "suppository"
  | "drops"
  | "spray"
  | "cream"
  | "powder";
export type DoseVerb = "take" | "use" | "apply" | "inject";
export type DoseUnit = "count" | "ml" | "puff" | "drop" | "spray" | "g" | "iu";
export type MedicineColor =
  | "red"
  | "orange"
  | "amber"
  | "green"
  | "teal"
  | "sky"
  | "blue"
  | "violet"
  | "pink"
  | "stone";
export type MedicineStatus = "active" | "paused" | "archived";
export type AlertKind = "notification" | "critical" | "alarm";
export type CreatedVia = "manual" | "photo" | "text" | "voice";

export interface Person {
  id: string;
  accountId: string;
  timeZone: string;
}

export interface DoseMove {
  id: string;
  version: number;
  dueAt: string;
  localDue: string;
  missedAfter: string;
}

export interface TimeZoneMove {
  personId: string;
  timeZone: string;
  at: string;
  nextPlanAt: string;
  nextDailyNoticeAt: string;
  nextMonthSummaryAt: string;
  doses: DoseMove[];
}

export interface PersonToPlan extends Person {
  hasMedicines: boolean;
}

export interface MedicineRecord {
  id: string;
  personId: string;
  name: string;
  activeIngredient: string | null;
  strength: string | null;
  form: MedicineForm;
  unit: DoseUnit;
  color: MedicineColor;
  notes: string;
  status: MedicineStatus;
  alert: AlertKind;
  lowStockDays: number;
  countsStock: boolean;
  courseEndsAt: string | null;
  courseEndsAtStock: number | null;
  catalogCode: string | null;
  createdVia: CreatedVia;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type ScheduleInput =
  | {
      id: string;
      kind: "times";
      startsOn: string;
      label?: string | null;
      times: DoseTime[];
      every: number;
      unit: RepeatUnit;
      weekdays?: number[] | null;
      cycle?: { onDays: number; offDays: number } | null;
    }
  | {
      id: string;
      kind: "interval" | "after_last";
      startsOn: string;
      label?: string | null;
      everyHours: number;
      first: DoseTime;
    }
  | { id: string; kind: "as_needed"; startsOn: string; label?: string | null };

export interface ScheduleRevision {
  id: string;
  seriesId: string;
  rule: ScheduleRule;
  label: string | null;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface Pause {
  id: string;
  startsAt: string;
  endsAt: string | null;
}

export interface StockMark {
  kind: "refill" | "adjust";
  totalAfter: number;
  imported: boolean;
  priceCents: number | null;
  currency: string | null;
}

export interface MedicineState {
  medicine: MedicineRecord;
  timeZone: string;
  schedules: ScheduleRevision[];
  stockTotal: number;
  stockMarks: StockMark[];
  stockAtImport: number | null;
  latestPause: Pause | null;
  doses: DoseRecord[];
  rules: Record<string, ScheduleRule>;
  anchors: Record<string, string>;
}

export interface StockMovement {
  id: string;
  kind: "refill" | "adjust";
  quantity: number;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export interface Refill {
  id: string;
  medicineId: string;
  quantity: number;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export interface RefillChanges {
  quantity?: number;
  priceCents?: number | null;
  currency?: string | null;
  occurredAt?: string;
}

export type StockInput =
  | {
      id: string;
      kind: "refill";
      quantity: number;
      priceCents?: number | null;
      currency?: string | null;
      occurredAt?: string;
    }
  | { id: string; kind: "adjust"; count: number; occurredAt?: string };

export interface CourseEnd {
  courseEndsAt: string | null;
  courseEndsAtStock: number | null;
}

export type ScheduleView = (
  | (Extract<ScheduleRule, { kind: "times" }> & {
      weekdays: number[] | null;
      cycle: { onDays: number; offDays: number } | null;
    })
  | Exclude<ScheduleRule, { kind: "times" }>
) & { id: string; label: string | null; effectiveFrom: string };

export interface Medicine extends Omit<MedicineRecord, "countsStock"> {
  pause: { startsAt: string; endsAt: string | null } | null;
  stock: number | null;
  packSize: number | null;
  lastPrice: { priceCents: number; currency: string } | null;
  finished: boolean;
  nextDoseAt: string | null;
  schedules: ScheduleView[];
}

export type MedicinesErrorCode =
  | "not_signed_in"
  | "invalid_input"
  | "too_many_changes"
  | "too_many_searches"
  | "time_zone_required"
  | "medicine_not_found"
  | "medicine_limit_reached"
  | "medicine_changed"
  | "medicine_archived"
  | "id_taken"
  | "course_end_needs_stock"
  | "pause_end_passed"
  | "medicine_paused"
  | "medicine_finished"
  | "medicine_not_as_needed"
  | "dose_not_found"
  | "dose_changed"
  | "refill_not_found"
  | "device_not_found"
  | "chapter_not_found"
  | "month_not_found"
  | "schedule_starts_after_course_end";

export class MedicinesError extends Error {
  readonly code: MedicinesErrorCode;

  constructor(code: MedicinesErrorCode) {
    super(code);
    this.name = "MedicinesError";
    this.code = code;
  }
}

export const statusFor: Record<MedicinesErrorCode, 400 | 401 | 404 | 409 | 429> = {
  not_signed_in: 401,
  invalid_input: 400,
  too_many_changes: 429,
  too_many_searches: 429,
  time_zone_required: 400,
  medicine_not_found: 404,
  medicine_limit_reached: 409,
  medicine_changed: 409,
  medicine_archived: 409,
  id_taken: 409,
  course_end_needs_stock: 400,
  pause_end_passed: 400,
  medicine_paused: 409,
  medicine_finished: 409,
  medicine_not_as_needed: 409,
  dose_not_found: 404,
  dose_changed: 409,
  refill_not_found: 404,
  device_not_found: 404,
  chapter_not_found: 404,
  month_not_found: 404,
  schedule_starts_after_course_end: 400,
};

export type RunsOut =
  | { readonly kind: "ranOut" }
  | { readonly kind: "today" }
  | { readonly kind: "tomorrow" }
  | { readonly kind: "inDays"; readonly days: number };

export interface MedicineRules {
  limits: { medicinesPerAccount: number; recentActivity: number };
  unitFits: (form: MedicineForm, unit: DoseUnit) => boolean;
  unitForForm: (form: MedicineForm, kept?: DoseUnit) => DoseUnit;
  newMedicineDefaults: {
    color: MedicineColor;
    alert: AlertKind;
    lowStockDays: number;
    createdVia: CreatedVia;
  };
  doseWindows: DoseWindows;
  inListOrder: (medicines: Medicine[]) => Medicine[];
  isRunningLow: (medicine: Medicine) => boolean;
  runsOut: (medicine: Medicine) => RunsOut | null;
  doseVerb: (...forms: readonly MedicineForm[]) => DoseVerb;
  doseTiming: (
    dose: Pick<DoseRecord, "source" | "dueAt">,
    takenAt: string | null,
  ) => DoseTiming | null;
  deleteReopens: (dose: Pick<DoseRecord, "source" | "localDue">, today: string) => boolean;
}

export interface RevisionChanges {
  ended: string[];
  relabeled: { id: string; label: string | null }[];
  started: ScheduleRevision[];
}

export interface MedicineStore {
  selfPerson(accountId: string): Promise<Person | undefined>;
  peopleToPlan(now: string, limit: number): Promise<PersonToPlan[]>;
  setNextPlans(plans: { personId: string; nextPlanAt: string }[]): Promise<void>;
  insertSelfPerson(person: Person, createdAt: string): Promise<void>;
  moveTimeZone(move: TimeZoneMove): Promise<void>;
  medicines(accountId: string, dosesSince: string): Promise<MedicineState[]>;
  medicine(
    accountId: string,
    medicineId: string,
    dosesSince: string,
  ): Promise<MedicineState | undefined>;
  medicineAccount(medicineId: string): Promise<string | undefined>;
  seriesMedicines(seriesIds: string[]): Promise<Map<string, string>>;
  movementMedicine(movementId: string): Promise<string | undefined>;
  countMedicines(accountId: string): Promise<number>;
  insertMedicine(
    medicine: MedicineRecord,
    schedules: ScheduleRevision[],
    firstStock: StockMovement | null,
  ): Promise<void>;
  updateMedicine(medicine: MedicineRecord, changes: RevisionChanges, at: string): Promise<void>;
  savePause(medicineId: string, pause: Pause, updatedAt: string): Promise<void>;
  changeStatus(
    medicineId: string,
    status: MedicineStatus,
    updatedAt: string,
    endPauseAt: string | null,
  ): Promise<void>;
  archive(medicineId: string, span: Pause, updatedAt: string): Promise<void>;
  setCourseEnd(medicineId: string, end: CourseEnd, updatedAt: string): Promise<void>;
  insertMovement(medicineId: string, movement: StockMovement, updatedAt: string): Promise<void>;
  refills(accountId: string, from: string, until: string): Promise<Refill[]>;
  refill(accountId: string, refillId: string): Promise<Refill | undefined>;
  recentRefills(medicineId: string, limit: number): Promise<Refill[]>;
  updateRefill(refill: Refill, correction: StockMovement | null): Promise<void>;
  deleteRefill(refill: Refill, correction: StockMovement | null): Promise<void>;
  deleteMedicine(medicineId: string): Promise<void>;
  deleteOwnedBy(accountId: string): Promise<void>;
}

export interface MedicinesContext {
  store: MedicineStore;
  rules: MedicineRules;
  accountId: string;
  now(): string;
  newId(): string;
  syncDoses(medicineIds: string[]): Promise<MedicineState[]>;
  moveTodaysDoses(medicineId: string, seriesIds: string[]): Promise<void>;
}

const recentDoseHours = 48;

export function dosesSince(now: string) {
  return new Date(Date.parse(now) - recentDoseHours * 3_600_000).toISOString();
}

export function ruleOf(input: ScheduleInput): ScheduleRule {
  switch (input.kind) {
    case "times":
      return {
        kind: "times",
        startsOn: input.startsOn,
        times: [...input.times].sort((a, b) => a.time.localeCompare(b.time)),
        every: input.every,
        unit: input.unit,
        weekdays: input.weekdays ? [...new Set(input.weekdays)].sort((a, b) => a - b) : null,
        cycle: input.cycle ?? null,
      };
    case "interval":
    case "after_last":
      return {
        kind: input.kind,
        startsOn: input.startsOn,
        everyHours: input.everyHours,
        first: input.first,
      };
    case "as_needed":
      return { kind: "as_needed", startsOn: input.startsOn };
  }
}

function sameTiming(a: ScheduleRule, b: ScheduleRule) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function reviseSchedules(
  current: ScheduleRevision[],
  wanted: ScheduleInput[],
  at: string,
  newId: () => string,
): RevisionChanges {
  const changes: RevisionChanges = { ended: [], relabeled: [], started: [] };
  const wantedIds = new Set(wanted.map(({ id }) => id));
  for (const revision of current) {
    if (!wantedIds.has(revision.seriesId)) changes.ended.push(revision.id);
  }
  for (const input of wanted) {
    const rule = ruleOf(input);
    const label = input.label ?? null;
    const revision = current.find(({ seriesId }) => seriesId === input.id);
    if (revision && sameTiming(revision.rule, rule)) {
      if (revision.label !== label) changes.relabeled.push({ id: revision.id, label });
      continue;
    }
    if (revision) changes.ended.push(revision.id);
    changes.started.push({
      id: newId(),
      seriesId: input.id,
      rule,
      label,
      effectiveFrom: at,
      effectiveUntil: null,
    });
  }
  return changes;
}

export function pauseInForce(pause: Pause | null, now: string) {
  if (!pause || pause.startsAt > now) return null;
  return pause.endsAt === null || pause.endsAt > now ? pause : null;
}

export function stockOf(state: Pick<MedicineState, "medicine" | "stockTotal">) {
  return state.medicine.countsStock ? Math.round(state.stockTotal * 1000) / 1000 : null;
}

export function packSizeOf(
  state: Pick<MedicineState, "medicine" | "stockTotal" | "stockMarks" | "stockAtImport">,
) {
  const stock = stockOf(state);
  if (stock === null) return null;
  const sinceImport = state.stockMarks.filter(({ imported }) => !imported);
  const latestRefill = sinceImport.findLastIndex(({ kind }) => kind === "refill");
  const sinceStart = sinceImport
    .slice(Math.max(latestRefill, 0))
    .map(({ totalAfter }) => totalAfter);
  const packAtImport =
    latestRefill === -1 && state.stockAtImport !== null ? [state.stockAtImport] : [];
  const highest = Math.max(stock, ...packAtImport, ...sinceStart);
  return Math.round(highest * 1000) / 1000;
}

export function lastPriceOf(marks: StockMark[]) {
  for (const { priceCents, currency } of marks.toReversed()) {
    if (priceCents !== null && currency !== null) return { priceCents, currency };
  }
  return null;
}

export function adjustment(stock: number | null, count: number) {
  return count - (stock ?? 0);
}

export function isFinished(state: MedicineState, now: string) {
  const { courseEndsAt, courseEndsAtStock } = state.medicine;
  if (courseEndsAt !== null && courseEndsAt <= now) return true;
  const stock = stockOf(state);
  return courseEndsAtStock !== null && stock !== null && stock <= courseEndsAtStock;
}

export function planInput(
  state: MedicineState,
  now: string,
  from: string,
  until: string,
): PlanInput {
  const { medicine } = state;
  return {
    timeZone: state.timeZone,
    now,
    from,
    until,
    revisions: state.schedules,
    rules: state.rules,
    doses: state.doses,
    anchors: state.anchors,
    stops: {
      archived: medicine.status === "archived",
      finished: isFinished(state, now),
      courseEndsAt: medicine.courseEndsAt,
      pause: state.latestPause,
    },
  };
}

function startOfToday(state: Pick<MedicineState, "timeZone">, now: string) {
  return startOfDay(localDateOf(now, state.timeZone), state.timeZone);
}

export function planAheadUntil(timeZone: string, now: string) {
  return startOfDay(addDays(localDateOf(now, timeZone), planAheadDays + 1), timeZone);
}

export function nextPlanAt(timeZone: string, now: string) {
  return startOfDay(addDays(localDateOf(now, timeZone), 1), timeZone);
}

export function planMedicineDoses(
  state: MedicineState,
  now: string,
  from = startOfToday(state, now),
) {
  return planDoses(planInput(state, now, from, planAheadUntil(state.timeZone, now)));
}

export function nextDoseAt(state: MedicineState, now: string) {
  const { medicine } = state;
  if (medicine.status === "archived" || isFinished(state, now)) return null;
  const pause = pauseInForce(state.latestPause, now);
  if (pause && pause.endsAt === null) return null;
  const planned = planMedicineDoses(state, now, now).wanted.find(
    ({ dueAt, existing }) => dueAt >= now && (existing === null || existing.status === "pending"),
  );
  if (planned) return planned.dueAt;
  const horizon = planAheadUntil(state.timeZone, now);
  const after = pause?.endsAt && pause.endsAt > horizon ? pause.endsAt : horizon;
  const next = state.schedules
    .map((revision) =>
      nextOccurrence(
        revision.rule,
        state.timeZone,
        after > revision.effectiveFrom ? after : revision.effectiveFrom,
        state.anchors[revision.seriesId] ?? null,
      ),
    )
    .map((occurrence) => occurrence?.at ?? null)
    .filter((at): at is string => at !== null)
    .sort()[0];
  if (next === undefined) return null;
  if (medicine.courseEndsAt !== null && next > medicine.courseEndsAt) return null;
  return next;
}

export function scheduleView({
  seriesId,
  rule,
  label,
  effectiveFrom,
}: ScheduleRevision): ScheduleView {
  return { ...rule, id: seriesId, label, effectiveFrom };
}

export function medicineOf(state: MedicineState, now: string): Medicine {
  const { countsStock: _countsStock, ...medicine } = state.medicine;
  const pause = medicine.status === "archived" ? null : pauseInForce(state.latestPause, now);
  return {
    ...medicine,
    status: medicine.status === "paused" && !pause ? "active" : medicine.status,
    pause: pause ? { startsAt: pause.startsAt, endsAt: pause.endsAt } : null,
    stock: stockOf(state),
    packSize: packSizeOf(state),
    lastPrice: lastPriceOf(state.stockMarks),
    finished: isFinished(state, now),
    nextDoseAt: nextDoseAt(state, now),
    schedules: state.schedules.map(scheduleView),
  };
}

function refuseSchedulesAfterEnd(
  timeZone: string,
  schedules: { startsOn: string }[],
  courseEndsAt: string | null,
) {
  if (courseEndsAt === null) return;
  const lastDay = localDay(courseEndsAt, timeZone);
  if (schedules.some(({ startsOn }) => dayNumber(startsOn) > lastDay)) {
    throw new MedicinesError("schedule_starts_after_course_end");
  }
}

async function refuseSeriesOfOtherMedicines(
  context: MedicinesContext,
  medicineId: string,
  seriesIds: string[],
) {
  const owners = await context.store.seriesMedicines(seriesIds);
  if ([...owners.values()].some((owner) => owner !== medicineId)) {
    throw new MedicinesError("id_taken");
  }
}

async function ownedMedicine(context: MedicinesContext, medicineId: string) {
  const state = await context.store.medicine(
    context.accountId,
    medicineId,
    dosesSince(context.now()),
  );
  if (!state) throw new MedicinesError("medicine_not_found");
  return state;
}

async function answer(context: MedicinesContext, medicineId: string) {
  return medicineOf(await ownedMedicine(context, medicineId), context.now());
}

async function synced(context: MedicinesContext, medicineId: string) {
  const [state] = await context.syncDoses([medicineId]);
  if (!state) throw new MedicinesError("medicine_not_found");
  return medicineOf(state, context.now());
}

export interface SelfPersonContext {
  store: Pick<MedicineStore, "selfPerson" | "insertSelfPerson">;
  accountId: string;
  now(): string;
  newId(): string;
}

export async function selfPerson(context: SelfPersonContext, timeZone: string | undefined) {
  const { store, accountId } = context;
  const existing = await store.selfPerson(accountId);
  if (existing) return existing;
  if (timeZone === undefined) throw new MedicinesError("time_zone_required");
  await store.insertSelfPerson({ id: context.newId(), accountId, timeZone }, context.now());
  const made = await store.selfPerson(accountId);
  if (!made) throw new MedicinesError("time_zone_required");
  return made;
}

export async function listMedicines(context: MedicinesContext) {
  const now = context.now();
  const states = await context.store.medicines(context.accountId, dosesSince(now));
  return context.rules.inListOrder(states.map((state) => medicineOf(state, now)));
}

function unitFor(rules: MedicineRules, form: MedicineForm, sent?: DoseUnit, kept?: DoseUnit) {
  if (sent === undefined) return rules.unitForForm(form, kept);
  if (!rules.unitFits(form, sent)) throw new MedicinesError("invalid_input");
  return sent;
}

export interface CreateMedicineInput {
  id: string;
  name: string;
  activeIngredient?: string | null;
  strength?: string | null;
  form: MedicineForm;
  unit?: DoseUnit;
  color?: MedicineColor;
  notes?: string;
  alert?: AlertKind;
  lowStockDays?: number;
  stock?: number | null;
  courseEndsAt?: string | null;
  courseEndsAtStock?: number | null;
  catalogCode?: string | null;
  createdVia?: CreatedVia;
  schedules: ScheduleInput[];
}

export async function createMedicine(
  context: MedicinesContext,
  input: CreateMedicineInput,
  timeZone: string | undefined,
): Promise<Medicine> {
  const { store, rules, accountId } = context;
  const owner = await store.medicineAccount(input.id);
  if (owner === accountId) return answer(context, input.id);
  if (owner !== undefined) throw new MedicinesError("id_taken");
  await refuseSeriesOfOtherMedicines(
    context,
    input.id,
    input.schedules.map(({ id }) => id),
  );
  const person = await selfPerson(context, timeZone);
  if ((await store.countMedicines(accountId)) >= rules.limits.medicinesPerAccount) {
    throw new MedicinesError("medicine_limit_reached");
  }
  const stock = input.stock ?? null;
  const courseEndsAt = input.courseEndsAt ?? null;
  const courseEndsAtStock = input.courseEndsAtStock ?? null;
  if (courseEndsAtStock !== null && stock === null) {
    throw new MedicinesError("course_end_needs_stock");
  }
  refuseSchedulesAfterEnd(person.timeZone, input.schedules, courseEndsAt);
  const now = context.now();
  const defaults = rules.newMedicineDefaults;
  const medicine: MedicineRecord = {
    id: input.id,
    personId: person.id,
    name: input.name,
    activeIngredient: input.activeIngredient ?? null,
    strength: input.strength ?? null,
    form: input.form,
    unit: unitFor(rules, input.form, input.unit),
    color: input.color ?? defaults.color,
    notes: input.notes ?? "",
    status: "active",
    alert: input.alert ?? defaults.alert,
    lowStockDays: input.lowStockDays ?? defaults.lowStockDays,
    countsStock: stock !== null,
    courseEndsAt,
    courseEndsAtStock,
    catalogCode: input.catalogCode ?? null,
    createdVia: input.createdVia ?? defaults.createdVia,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  const { started } = reviseSchedules([], input.schedules, now, () => context.newId());
  const firstStock =
    stock !== null && stock > 0
      ? {
          id: context.newId(),
          kind: "adjust" as const,
          quantity: stock,
          priceCents: null,
          currency: null,
          occurredAt: now,
        }
      : null;
  await store.insertMedicine(medicine, started, firstStock);
  return synced(context, medicine.id);
}

export interface MedicineChanges {
  version: number;
  name?: string;
  activeIngredient?: string | null;
  strength?: string | null;
  form?: MedicineForm;
  unit?: DoseUnit;
  color?: MedicineColor;
  notes?: string;
  alert?: AlertKind;
  lowStockDays?: number;
  catalogCode?: string | null;
  schedules?: ScheduleInput[];
}

export async function updateMedicine(
  context: MedicinesContext,
  medicineId: string,
  changes: MedicineChanges,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  const { medicine } = state;
  if (changes.version !== medicine.version) throw new MedicinesError("medicine_changed");
  const now = context.now();
  const revisions = changes.schedules
    ? reviseSchedules(state.schedules, changes.schedules, now, () => context.newId())
    : { ended: [], relabeled: [], started: [] };
  if (changes.schedules) {
    await refuseSeriesOfOtherMedicines(
      context,
      medicineId,
      changes.schedules.map(({ id }) => id),
    );
    refuseSchedulesAfterEnd(state.timeZone, changes.schedules, medicine.courseEndsAt);
  }
  const form = changes.form ?? medicine.form;
  const next: MedicineRecord = {
    ...medicine,
    name: changes.name ?? medicine.name,
    activeIngredient:
      changes.activeIngredient === undefined ? medicine.activeIngredient : changes.activeIngredient,
    strength: changes.strength === undefined ? medicine.strength : changes.strength,
    form,
    unit: unitFor(context.rules, form, changes.unit, medicine.unit),
    color: changes.color ?? medicine.color,
    notes: changes.notes ?? medicine.notes,
    alert: changes.alert ?? medicine.alert,
    lowStockDays: changes.lowStockDays ?? medicine.lowStockDays,
    catalogCode: changes.catalogCode === undefined ? medicine.catalogCode : changes.catalogCode,
    version: medicine.version + 1,
    updatedAt: now,
  };
  await context.store.updateMedicine(next, revisions, now);
  const retimed = revisions.started
    .map(({ seriesId }) => seriesId)
    .filter((seriesId) => state.schedules.some((revision) => revision.seriesId === seriesId));
  if (retimed.length > 0) await context.moveTodaysDoses(medicineId, retimed);
  return synced(context, medicineId);
}

export async function pauseMedicine(
  context: MedicinesContext,
  medicineId: string,
  until: string | null,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") throw new MedicinesError("medicine_archived");
  const now = context.now();
  if (until !== null && until <= now) throw new MedicinesError("pause_end_passed");
  const current = pauseInForce(state.latestPause, now);
  const pause = current
    ? { ...current, endsAt: until }
    : { id: context.newId(), startsAt: now, endsAt: until };
  await context.store.savePause(medicineId, pause, now);
  return synced(context, medicineId);
}

export async function resumeMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") throw new MedicinesError("medicine_archived");
  const now = context.now();
  await context.store.changeStatus(medicineId, "active", now, now);
  return synced(context, medicineId);
}

export async function archiveMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") return medicineOf(state, context.now());
  const now = context.now();
  await context.store.archive(
    medicineId,
    { id: context.newId(), startsAt: now, endsAt: null },
    now,
  );
  return synced(context, medicineId);
}

export async function restoreMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status !== "archived") return medicineOf(state, context.now());
  const now = context.now();
  await context.store.changeStatus(medicineId, "active", now, now);
  return synced(context, medicineId);
}

export async function setCourseEnd(
  context: MedicinesContext,
  medicineId: string,
  end: CourseEnd,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  if (end.courseEndsAtStock !== null && !state.medicine.countsStock) {
    throw new MedicinesError("course_end_needs_stock");
  }
  refuseSchedulesAfterEnd(
    state.timeZone,
    state.schedules.map(({ rule }) => rule),
    end.courseEndsAt,
  );
  await context.store.setCourseEnd(medicineId, end, context.now());
  return synced(context, medicineId);
}

export async function recordStock(
  context: MedicinesContext,
  medicineId: string,
  input: StockInput,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  const recordedOn = await context.store.movementMedicine(input.id);
  if (recordedOn === medicineId) return medicineOf(state, context.now());
  if (recordedOn !== undefined) throw new MedicinesError("id_taken");
  const now = context.now();
  const movement: StockMovement =
    input.kind === "refill"
      ? {
          id: input.id,
          kind: "refill",
          quantity: input.quantity,
          priceCents: input.priceCents ?? null,
          currency: input.currency ?? null,
          occurredAt: input.occurredAt ?? now,
        }
      : {
          id: input.id,
          kind: "adjust",
          quantity: adjustment(stockOf(state), input.count),
          priceCents: null,
          currency: null,
          occurredAt: input.occurredAt ?? now,
        };
  await context.store.insertMovement(medicineId, movement, now);
  return synced(context, medicineId);
}

async function ownedRefill(context: MedicinesContext, refillId: string) {
  const refill = await context.store.refill(context.accountId, refillId);
  if (!refill) throw new MedicinesError("refill_not_found");
  return refill;
}

async function correctionToZero(
  context: MedicinesContext,
  refill: Refill,
  quantity: number,
): Promise<StockMovement | null> {
  const state = await ownedMedicine(context, refill.medicineId);
  const stock = stockOf(state);
  if (stock === null) return null;
  const shortfall = refill.quantity - quantity - stock;
  if (shortfall <= 0) return null;
  return {
    id: context.newId(),
    kind: "adjust",
    quantity: Math.round(shortfall * 1000) / 1000,
    priceCents: null,
    currency: null,
    occurredAt: context.now(),
  };
}

export async function editRefill(
  context: MedicinesContext,
  refillId: string,
  changes: RefillChanges,
): Promise<Medicine> {
  const refill = await ownedRefill(context, refillId);
  const quantity = changes.quantity ?? refill.quantity;
  await context.store.updateRefill(
    {
      ...refill,
      quantity,
      priceCents: changes.priceCents === undefined ? refill.priceCents : changes.priceCents,
      currency: changes.currency === undefined ? refill.currency : changes.currency,
      occurredAt: changes.occurredAt ?? refill.occurredAt,
    },
    await correctionToZero(context, refill, quantity),
  );
  return synced(context, refill.medicineId);
}

export async function deleteRefill(context: MedicinesContext, refillId: string) {
  const refill = await ownedRefill(context, refillId);
  await context.store.deleteRefill(refill, await correctionToZero(context, refill, 0));
  return synced(context, refill.medicineId);
}

export async function deleteMedicine(context: MedicinesContext, medicineId: string) {
  await ownedMedicine(context, medicineId);
  await context.store.deleteMedicine(medicineId);
}

export interface CatalogLink {
  activeIngredient: string | null;
  catalogCode: string | null;
}

export interface MedicineInfo extends CatalogLink {
  leafletUrl: string | null;
}

interface DraftToMatch extends CatalogLink {
  name: string | null;
  strength: string | null;
}

export async function matchCatalog<Draft extends DraftToMatch>(
  catalog: MedicineCatalog,
  drafts: readonly Draft[],
): Promise<Draft[]> {
  return Promise.all(
    drafts.map(async (draft) => {
      if (draft.name === null) return draft;
      const found = await catalog.match([draft.name, draft.strength ?? ""].join(" ").trim());
      return found
        ? { ...draft, activeIngredient: found.activeIngredient, catalogCode: found.catalogCode }
        : draft;
    }),
  );
}

export interface CatalogFits {
  readonly nameLength: number;
  readonly ingredientLength: number;
}

export async function suggestCatalogMedicines(
  catalog: MedicineCatalog,
  typed: string,
  fits: CatalogFits,
) {
  const found = await catalog.suggest(typed);
  return {
    medicines: found
      .filter(({ name }) => name.length <= fits.nameLength)
      .map(({ name, activeIngredient, catalogCode }) => ({
        name,
        activeIngredient:
          activeIngredient === "" || activeIngredient.length > fits.ingredientLength
            ? null
            : activeIngredient,
        catalogCode,
      })),
  };
}

export async function readMedicineInfo(
  context: MedicinesContext,
  catalog: MedicineCatalog,
  medicineId: string,
): Promise<MedicineInfo> {
  const { medicine } = await ownedMedicine(context, medicineId);
  const leaflet =
    medicine.catalogCode === null ? null : await catalog.leaflet(medicine.catalogCode);
  return {
    activeIngredient: medicine.activeIngredient ?? leaflet?.activeIngredient ?? null,
    catalogCode: medicine.catalogCode,
    leafletUrl: leaflet?.leafletUrl ?? null,
  };
}
