import type {
  CourseEnd,
  Medicine,
  MedicineErrorCode,
  Person,
  Refill,
  Schedule,
  ScheduleErrorCode,
  ScheduleInput,
  StockMovementKind,
} from "@capshug/contracts";
import { toThousandths } from "@capshug/contracts/rules";
import {
  missedAfter,
  planAheadDays,
  planDoses,
  type DoseRecord,
  type PlanInput,
} from "../doses/plan.pure.ts";
import {
  addDays,
  localDateOf,
  localDueOf,
  nextOccurrence,
  startOfDay,
  wallTimeOn,
  type ScheduleRule,
} from "./occurrences.pure.ts";

export interface OwnedPerson extends Pick<Person, "id" | "timeZone"> {
  accountId: string;
}

export type NamedPerson = OwnedPerson & Person;

export interface DoseMove {
  id: string;
  version: number;
  dueAt: string;
  localDue: string;
  missedAfter: string;
}

export interface CourseEndMove {
  medicineId: string;
  courseEndsAt: string;
}

export interface TimeZoneMove {
  personId: string;
  timeZone: string;
  at: string;
  nextPlanAt: string;
  nextDailyNoticeAt: string;
  nextMonthSummaryAt: string;
  doses: DoseMove[];
  courseEnds: CourseEndMove[];
}

export interface PersonToPlan extends OwnedPerson {
  hasMedicines: boolean;
}

export interface MedicineRecord extends Omit<
  Medicine,
  "pause" | "stock" | "lastPrice" | "finished" | "nextDoseAt" | "schedules"
> {
  countsStock: boolean;
}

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
  priceCents: number | null;
  currency: string | null;
}

export interface MedicineState {
  medicine: MedicineRecord;
  timeZone: string;
  schedules: ScheduleRevision[];
  stockTotal: number;
  stockMarks: StockMark[];
  pauses: Pause[];
  doses: DoseRecord[];
  rules: Record<string, ScheduleRule>;
  anchors: Record<string, string>;
}

export interface StockMovement {
  id: string;
  kind: Exclude<StockMovementKind, "dose">;
  quantity: number;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export type CourseEndValues = Omit<CourseEnd, "expected">;

export type MedicinesErrorCode =
  | Exclude<MedicineErrorCode, ScheduleErrorCode>
  | Extract<ScheduleErrorCode, "schedule_starts_after_course_end">
  | "subscription_required";

export class MedicinesError extends Error {
  readonly code: MedicinesErrorCode;

  constructor(code: MedicinesErrorCode) {
    super(code);
    this.name = "MedicinesError";
    this.code = code;
  }
}

export const statusFor: Record<MedicinesErrorCode, 400 | 401 | 402 | 404 | 409 | 429> = {
  not_signed_in: 401,
  subscription_required: 402,
  invalid_input: 400,
  too_many_changes: 429,
  too_many_searches: 429,
  time_zone_required: 400,
  person_not_found: 404,
  person_limit_reached: 409,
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

export type MedicineLimits = Record<
  "medicinesPerAccount" | "peoplePerAccount" | "recentActivity",
  number
>;

export interface RevisionChanges {
  ended: string[];
  relabeled: { id: string; label: string | null }[];
  started: ScheduleRevision[];
}

export interface MedicineStore {
  selfPerson(accountId: string): Promise<NamedPerson | undefined>;
  people(accountId: string): Promise<NamedPerson[]>;
  personAccount(personId: string): Promise<string | undefined>;
  insertPerson(person: NamedPerson, createdAt: string, limit: number): Promise<void>;
  renamePerson(personId: string, name: string, updatedAt: string): Promise<void>;
  deletePerson(personId: string): Promise<void>;
  peopleToPlan(now: string, limit: number): Promise<PersonToPlan[]>;
  setNextPlans(plans: { personId: string; nextPlanAt: string }[]): Promise<void>;
  insertSelfPerson(person: OwnedPerson, createdAt: string): Promise<void>;
  moveTimeZone(move: TimeZoneMove): Promise<void>;
  medicines(accountId: string, dosesSince: string, personId?: string): Promise<MedicineState[]>;
  medicine(
    accountId: string,
    medicineId: string,
    dosesSince: string,
  ): Promise<MedicineState | undefined>;
  medicineAccount(medicineId: string): Promise<string | undefined>;
  seriesMedicines(seriesIds: string[]): Promise<Map<string, string>>;
  movementMedicine(movementId: string): Promise<string | undefined>;
  countMedicines(accountId: string, filter?: "nonArchived"): Promise<number>;
  insertMedicine(
    medicine: MedicineRecord,
    schedules: ScheduleRevision[],
    firstStock: StockMovement | null,
    medicineLimit?: number,
  ): Promise<void>;
  updateMedicine(
    medicine: MedicineRecord,
    changes: RevisionChanges,
    at: string,
    moves: DoseMove[],
  ): Promise<void>;
  savePause(medicineId: string, pause: Pause, updatedAt: string): Promise<void>;
  activate(
    medicineId: string,
    action: "restore" | "resume",
    at: string,
    medicineLimit?: number,
  ): Promise<void>;
  archive(medicineId: string, span: Pause, updatedAt: string): Promise<void>;
  setCourseEnd(
    medicineId: string,
    end: CourseEndValues,
    updatedAt: string,
    expected?: CourseEndValues,
  ): Promise<void>;
  insertMovement(
    medicineId: string,
    movement: StockMovement,
    boxSize: number | null,
    updatedAt: string,
    expectedStock?: number | null,
  ): Promise<void>;
  refills(accountId: string, from: string, until: string, personId?: string): Promise<Refill[]>;
  refill(accountId: string, refillId: string): Promise<Refill | undefined>;
  recentRefills(medicineId: string, limit: number): Promise<Refill[]>;
  updateRefill(refill: Refill, correction: StockMovement | null, previous: Refill): Promise<void>;
  deleteRefill(refill: Refill, correction: StockMovement | null): Promise<void>;
  deleteMedicine(medicineId: string): Promise<void>;
  deleteOwnedBy(accountId: string): Promise<void>;
}

export interface MedicinesContext {
  medicineLimit?: number;
  store: MedicineStore;
  limits: MedicineLimits;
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
  return state.medicine.countsStock ? toThousandths(state.stockTotal) : null;
}

export function boxSizeStartingAt(stock: number | null) {
  return stock !== null && stock > 0 ? toThousandths(stock) : null;
}

function lastPriceOf(marks: StockMark[]) {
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
      pauses: state.pauses,
    },
  };
}

export function doseMoves(state: MedicineState, timeZone: string, now: string): DoseMove[] {
  return state.doses.flatMap((dose) => {
    if (dose.source !== "schedule" || dose.status !== "pending" || dose.dueAt <= now) return [];
    const rule = dose.scheduleId === null ? undefined : state.rules[dose.scheduleId];
    if (!rule || rule.kind === "after_last") return [];
    const dueAt = wallTimeOn(dose.localDue.slice(0, 10), dose.localDue.slice(11), timeZone);
    if (dueAt <= now || dueAt === dose.dueAt) return [];
    const { id, version, localDue } = dose;
    return [{ id, version, dueAt, localDue, missedAfter: missedAfter(rule, timeZone, dueAt) }];
  });
}

export function courseEndIn(state: MedicineState, timeZone: string, now: string) {
  const { courseEndsAt } = state.medicine;
  if (courseEndsAt === null || courseEndsAt <= now || state.timeZone === timeZone) {
    return courseEndsAt;
  }
  const localEnd = localDueOf(courseEndsAt, state.timeZone);
  const end = wallTimeOn(localEnd.slice(0, 10), localEnd.slice(11), timeZone);
  const moved = new Set(doseMoves(state, timeZone, now).map(({ id }) => id));
  const cutsOffDose = state.doses.some(
    ({ id, status, dueAt }) =>
      status === "pending" && !moved.has(id) && dueAt >= end && dueAt < courseEndsAt,
  );
  return cutsOffDose ? courseEndsAt : end;
}

function startOfToday(state: Pick<MedicineState, "timeZone">, now: string) {
  return startOfDay(localDateOf(now, state.timeZone), state.timeZone);
}

function planAheadUntil(timeZone: string, now: string) {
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

function nextDoseAt(state: MedicineState, now: string) {
  const { medicine } = state;
  if (medicine.status === "archived" || isFinished(state, now)) return null;
  const pause = pauseInForce(state.pauses[0] ?? null, now);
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
  if (medicine.courseEndsAt !== null && next >= medicine.courseEndsAt) return null;
  return next;
}

export function scheduleView({ seriesId, rule, label, effectiveFrom }: ScheduleRevision): Schedule {
  return { ...rule, id: seriesId, label, effectiveFrom };
}

export function medicineOf(state: MedicineState, now: string): Medicine {
  const { countsStock: _countsStock, ...medicine } = state.medicine;
  const pause = medicine.status === "archived" ? null : pauseInForce(state.pauses[0] ?? null, now);
  return {
    ...medicine,
    status: medicine.status === "paused" && !pause ? "active" : medicine.status,
    pause: pause ? { startsAt: pause.startsAt, endsAt: pause.endsAt } : null,
    stock: stockOf(state),
    lastPrice: lastPriceOf(state.stockMarks),
    finished: isFinished(state, now),
    nextDoseAt: nextDoseAt(state, now),
    schedules: state.schedules.map(scheduleView),
  };
}
