import {
  addDays,
  localDateOf,
  localDueOf,
  nextOccurrence,
  occurrencesBetween,
  sameTimeNextDay,
  startOfDay,
  type Occurrence,
  type ScheduleRule,
} from "../medicines/occurrences.pure.ts";

export type StoredDoseStatus = "pending" | "taken" | "skipped" | "missed";
export type DoseSource = "schedule" | "as_needed";

export interface DoseRecord {
  id: string;
  medicineId: string;
  scheduleId: string | null;
  seriesId: string | null;
  label: string | null;
  localDue: string;
  dueAt: string;
  amount: number;
  status: StoredDoseStatus;
  takenAt: string | null;
  source: DoseSource;
  missedAfter: string | null;
  snoozedUntil: string | null;
  version: number;
}

export interface PlanRevision {
  id: string;
  seriesId: string;
  rule: ScheduleRule;
  effectiveFrom: string;
}

export interface DoseStops {
  archived: boolean;
  finished: boolean;
  courseEndsAt: string | null;
  pause: { startsAt: string; endsAt: string | null } | null;
}

export interface PlanInput {
  timeZone: string;
  now: string;
  from: string;
  until: string;
  revisions: PlanRevision[];
  rules: Record<string, ScheduleRule>;
  doses: DoseRecord[];
  anchors: Record<string, string>;
  stops: DoseStops;
}

export interface PlannedDose {
  scheduleId: string;
  seriesId: string;
  localDue: string;
  dueAt: string;
  amount: number;
  missedAfter: string;
  existing: DoseRecord | null;
}

export interface DosePlan {
  wanted: PlannedDose[];
  insert: PlannedDose[];
  remove: string[];
}

export const planAheadDays = 3;

const minute = 60_000;
const hour = 60 * minute;
const beginning = "0000-01-01T00:00:00.000Z";
const end = "9999-12-31T00:00:00.000Z";

function later(instant: string, milliseconds: number) {
  return new Date(Date.parse(instant) + milliseconds).toISOString();
}

export function missedAfter(rule: ScheduleRule, timeZone: string, dueAt: string) {
  const cap = sameTimeNextDay(dueAt, timeZone);
  const next =
    rule.kind === "after_last"
      ? later(dueAt, rule.everyHours * hour)
      : nextOccurrence(rule, timeZone, later(dueAt, minute))?.at;
  return next !== undefined && next < cap ? next : cap;
}

function stopped(stops: DoseStops, at: string) {
  if (stops.archived || stops.finished) return true;
  if (stops.courseEndsAt !== null && at > stops.courseEndsAt) return true;
  const { pause } = stops;
  return pause !== null && pause.startsAt <= at && (pause.endsAt === null || at < pause.endsAt);
}

function localDueOfOccurrence(occurrence: Occurrence, timeZone: string) {
  return `${localDateOf(occurrence.at, timeZone)}T${occurrence.time}`;
}

function slotIndex(rule: ScheduleRule, timeZone: string, localDue: string) {
  const date = localDue.slice(0, 10);
  return occurrencesBetween(
    rule,
    timeZone,
    startOfDay(date, timeZone),
    startOfDay(addDays(date, 1), timeZone),
  ).findIndex((occurrence) => localDueOfOccurrence(occurrence, timeZone) === localDue);
}

function isReplaced(dose: DoseRecord, now: string) {
  return dose.status === "pending" && dose.dueAt >= now;
}

function doseSlot(input: PlanInput, dose: DoseRecord) {
  const rule = dose.scheduleId === null ? undefined : input.rules[dose.scheduleId];
  return rule ? slotIndex(rule, input.timeZone, dose.localDue) : -1;
}

function usedSlots(input: PlanInput, revision: PlanRevision) {
  const slots = new Set<string>();
  for (const dose of input.doses) {
    if (dose.seriesId !== revision.seriesId || isReplaced(dose, input.now)) continue;
    if (dose.scheduleId === revision.id) continue;
    const index = doseSlot(input, dose);
    if (index >= 0) slots.add(`${dose.localDue.slice(0, 10)}#${index}`);
  }
  return slots;
}

function plannedAt(revision: PlanRevision, timeZone: string, occurrence: Occurrence): PlannedDose {
  return {
    scheduleId: revision.id,
    seriesId: revision.seriesId,
    localDue: localDueOfOccurrence(occurrence, timeZone),
    dueAt: occurrence.at,
    amount: occurrence.amount,
    missedAfter: missedAfter(revision.rule, timeZone, occurrence.at),
    existing: null,
  };
}

function onTimes(input: PlanInput, revision: PlanRevision, until: string): PlannedDose[] {
  const { rule } = revision;
  const { timeZone } = input;
  const start = input.from > revision.effectiveFrom ? input.from : revision.effectiveFrom;
  if (start >= until) return [];
  const used = usedSlots(input, revision);
  const planned: PlannedDose[] = [];
  for (const occurrence of occurrencesBetween(rule, timeZone, start, until)) {
    if (stopped(input.stops, occurrence.at)) continue;
    const dose = plannedAt(revision, timeZone, occurrence);
    if (used.size > 0) {
      const slot = `${dose.localDue.slice(0, 10)}#${slotIndex(rule, timeZone, dose.localDue)}`;
      if (used.has(slot)) continue;
    }
    planned.push(dose);
  }
  return planned;
}

function afterLast(input: PlanInput, revision: PlanRevision, until: string): PlannedDose[] {
  const { rule } = revision;
  if (rule.kind !== "after_last") return [];
  const { timeZone, now, stops } = input;
  const overdue = input.doses.some(
    (dose) => dose.seriesId === revision.seriesId && dose.status === "pending" && dose.dueAt < now,
  );
  if (overdue) return [];
  const anchor = input.anchors[revision.seriesId] ?? null;
  const [first] = occurrencesBetween(rule, timeZone, beginning, end, anchor);
  if (!first) return [];
  let at = first.at;
  const { pause } = stops;
  if (pause !== null && pause.startsAt <= at && (pause.endsAt === null || at < pause.endsAt)) {
    if (pause.endsAt === null) return [];
    at = pause.endsAt;
  }
  while (missedAfter(rule, timeZone, at) <= now) at = later(at, rule.everyHours * hour);
  if (stopped(stops, at) || at >= until) return [];
  return [
    {
      scheduleId: revision.id,
      seriesId: revision.seriesId,
      localDue: localDueOf(at, timeZone),
      dueAt: at,
      amount: rule.first.amount,
      missedAfter: missedAfter(rule, timeZone, at),
      existing: null,
    },
  ];
}

function dosesKeptAtTheirOldTimeAfterAMove(
  input: PlanInput,
  upcoming: DoseRecord[],
): PlannedDose[] {
  const windowStart = localDueOf(input.from, input.timeZone);
  return upcoming.flatMap((dose) => {
    const revision = input.revisions.find(({ id }) => id === dose.scheduleId);
    if (dose.localDue >= windowStart || !revision || revision.rule.kind === "after_last") return [];
    if (stopped(input.stops, dose.dueAt)) return [];
    return [
      {
        scheduleId: revision.id,
        seriesId: revision.seriesId,
        localDue: dose.localDue,
        dueAt: dose.dueAt,
        amount: dose.amount,
        missedAfter: dose.missedAfter ?? missedAfter(revision.rule, input.timeZone, dose.dueAt),
        existing: dose,
      },
    ];
  });
}

export interface DoseMove {
  dose: DoseRecord;
  to: PlannedDose;
}

export interface TodaysMove {
  move: DoseMove[];
  insert: PlannedDose[];
  remove: string[];
}

function dealtWith(dose: DoseRecord, now: string) {
  return dose.status !== "pending" || (dose.missedAfter !== null && dose.missedAfter <= now);
}

export function todaysMove(
  input: PlanInput,
  changed: PlanRevision[],
  seriesStarted: Record<string, string>,
): TodaysMove {
  const { timeZone, now } = input;
  const today = localDateOf(now, timeZone);
  const result: TodaysMove = { move: [], insert: [], remove: [] };
  const open = (planned: PlannedDose) =>
    planned.missedAfter > now && !stopped(input.stops, planned.dueAt);
  for (const revision of changed) {
    if (revision.rule.kind === "after_last" || revision.rule.kind === "as_needed") continue;
    const earlier = input.doses.filter(
      (dose) =>
        dose.source === "schedule" &&
        dose.seriesId === revision.seriesId &&
        dose.scheduleId !== revision.id &&
        dose.localDue.startsWith(today),
    );
    const bySlot = new Map(earlier.map((dose) => [doseSlot(input, dose), dose]));
    const wanted = occurrencesBetween(
      revision.rule,
      timeZone,
      startOfDay(today, timeZone),
      startOfDay(addDays(today, 1), timeZone),
    ).map((occurrence) => plannedAt(revision, timeZone, occurrence));
    const moves = wanted.flatMap((planned, slot) => {
      const dose = bySlot.get(slot);
      return dose && !dealtWith(dose, now) && open(planned) ? [{ dose, to: planned }] : [];
    });
    const leaving = new Set(moves.map(({ dose }) => dose.id));
    const removed = earlier.filter(
      (dose) => !dealtWith(dose, now) && doseSlot(input, dose) >= wanted.length,
    );
    for (const { id } of removed) leaving.add(id);
    const held = new Set(earlier.filter(({ id }) => !leaving.has(id)).map((dose) => dose.localDue));
    const moved = [...moves];
    const blocked = () => moved.findIndex(({ to }) => held.has(to.localDue));
    for (let at = blocked(); at >= 0; at = blocked()) {
      held.add(moved.splice(at, 1)[0]!.dose.localDue);
    }
    for (const { to } of moved) held.add(to.localDue);
    const started = seriesStarted[revision.seriesId] ?? revision.effectiveFrom;
    result.move.push(...moved.map(({ dose, to }) => ({ dose, to: { ...to, existing: dose } })));
    result.remove.push(...removed.map(({ id }) => id));
    result.insert.push(
      ...wanted.filter(
        (planned, slot) =>
          !bySlot.has(slot) &&
          planned.dueAt >= started &&
          open(planned) &&
          !held.has(planned.localDue),
      ),
    );
  }
  return result;
}

export function planDoses(input: PlanInput): DosePlan {
  const upcoming = input.doses.filter(
    (dose) => dose.source === "schedule" && dose.status === "pending" && dose.dueAt >= input.now,
  );
  const until = [input.until, ...upcoming.map(({ dueAt }) => later(dueAt, minute))].sort().at(-1);
  const bySlot = new Map(
    input.doses.flatMap((dose) =>
      dose.seriesId === null ? [] : [[`${dose.seriesId}#${dose.localDue}`, dose] as const],
    ),
  );
  const wanted = dosesKeptAtTheirOldTimeAfterAMove(input, upcoming);
  const insert: PlannedDose[] = [];
  const kept = new Set(wanted.map(({ existing }) => existing?.id));
  for (const revision of input.revisions) {
    const planned =
      revision.rule.kind === "after_last"
        ? afterLast(input, revision, until ?? input.until)
        : onTimes(input, revision, until ?? input.until);
    for (const dose of planned) {
      const found = bySlot.get(`${dose.seriesId}#${dose.localDue}`);
      const replaceable =
        found !== undefined &&
        found.scheduleId !== revision.id &&
        found.status === "pending" &&
        found.dueAt >= input.now;
      if (found && !replaceable) {
        kept.add(found.id);
        wanted.push({ ...dose, existing: found });
        continue;
      }
      wanted.push(dose);
      insert.push(dose);
    }
  }
  const remove = upcoming.filter(({ id }) => !kept.has(id)).map(({ id }) => id);
  return { wanted: wanted.sort((a, b) => a.dueAt.localeCompare(b.dueAt)), insert, remove };
}
