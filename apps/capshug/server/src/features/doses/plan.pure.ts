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
  pauses: { startsAt: string; endsAt: string | null }[];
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
  if (stops.courseEndsAt !== null && at >= stops.courseEndsAt) return true;
  return stops.pauses.some(
    (pause) => pause.startsAt <= at && (pause.endsAt === null || at < pause.endsAt),
  );
}

function localDueOfOccurrence(occurrence: Occurrence, timeZone: string) {
  return `${localDateOf(occurrence.at, timeZone)}T${occurrence.time}`;
}

function daySlots(rule: ScheduleRule, timeZone: string, date: string) {
  return occurrencesBetween(
    rule,
    timeZone,
    startOfDay(date, timeZone),
    startOfDay(addDays(date, 1), timeZone),
  );
}

function settled(dose: DoseRecord) {
  return dose.status === "taken" || dose.status === "skipped";
}

function canMoveTo(dose: DoseRecord, planned: PlannedDose, input: PlanInput) {
  return (
    settled(dose) ||
    (!stopped(input.stops, planned.dueAt) &&
      (planned.missedAfter > input.now ||
        (dose.missedAfter !== null && dose.missedAfter <= input.now)))
  );
}

function pairSlots(
  input: PlanInput,
  revision: PlanRevision,
  day: string,
  doses: DoseRecord[],
  wanted: PlannedDose[],
) {
  const pairs = new Map<PlannedDose, DoseRecord>();
  const remaining = new Set(doses);
  for (const planned of wanted) {
    const exact = doses.find((dose) => dose.localDue === planned.localDue);
    if (exact) {
      pairs.set(planned, exact);
      remaining.delete(exact);
    }
  }
  const available = wanted.filter((planned) => !pairs.has(planned));
  const candidates = [];
  for (const dose of remaining) {
    const rule = dose.scheduleId && input.rules[dose.scheduleId];
    if (!rule || rule.kind !== revision.rule.kind || rule.kind === "after_last") continue;
    const index = daySlots(rule, input.timeZone, day).findIndex(
      (occurrence) => localDueOfOccurrence(occurrence, input.timeZone) === dose.localDue,
    );
    if (index >= 0) candidates.push({ dose, index });
  }
  if (candidates.length > available.length) {
    candidates.sort((a, b) => Number(settled(a.dose)) - Number(settled(b.dose)));
    candidates.length = available.length;
    candidates.sort((a, b) => a.dose.localDue.localeCompare(b.dose.localDue));
  }
  const unpaired: DoseRecord[] = [];
  for (const [position, { dose, index }] of candidates.entries()) {
    const target = candidates.length === available.length ? available[position] : wanted[index];
    if (target && !pairs.has(target) && canMoveTo(dose, target, input)) pairs.set(target, dose);
    else unpaired.push(dose);
  }
  for (const dose of unpaired) {
    const target = available.find(
      (planned) => !pairs.has(planned) && canMoveTo(dose, planned, input),
    );
    if (target) pairs.set(target, dose);
  }
  return pairs;
}

function usedSlots(input: PlanInput, revision: PlanRevision) {
  const used = new Set<string>();
  const series = input.doses.filter((dose) => dose.seriesId === revision.seriesId);
  const held = (dose: DoseRecord) =>
    dose.scheduleId !== revision.id && (dose.status !== "pending" || dose.dueAt < input.now);
  const days = new Set(series.filter(held).map((dose) => dose.localDue.slice(0, 10)));
  for (const day of days) {
    const wanted = daySlots(revision.rule, input.timeZone, day).map((occurrence) =>
      plannedAt(revision, input.timeZone, occurrence),
    );
    const pairs = pairSlots(
      input,
      revision,
      day,
      series.filter((dose) => dose.localDue.startsWith(day)),
      wanted,
    );
    for (const [planned, dose] of pairs) {
      if (held(dose)) used.add(planned.localDue);
    }
  }
  return used;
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
    if (used.has(dose.localDue)) continue;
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
  for (const pause of stops.pauses.toReversed()) {
    if (pause.startsAt > at || (pause.endsAt !== null && at >= pause.endsAt)) continue;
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

function earlierDoses(input: PlanInput, revision: PlanRevision, today: string, remove: string[]) {
  const { now } = input;
  const earlier: DoseRecord[] = [];
  for (const dose of input.doses) {
    if (
      dose.source !== "schedule" ||
      dose.seriesId !== revision.seriesId ||
      dose.scheduleId === revision.id
    )
      continue;
    if (dose.localDue.startsWith(today)) earlier.push(dose);
    else if (
      dose.status === "pending" &&
      dose.dueAt < now &&
      dose.missedAfter !== null &&
      dose.missedAfter > now &&
      (revision.rule.kind === "as_needed" ||
        (dose.scheduleId && input.rules[dose.scheduleId]?.kind === "after_last"))
    )
      remove.push(dose.id);
  }
  return earlier;
}

export function todaysMove(input: PlanInput, changed: PlanRevision[]): TodaysMove {
  const { timeZone, now } = input;
  const today = localDateOf(now, timeZone);
  const result: TodaysMove = { move: [], insert: [], remove: [] };
  for (const revision of changed) {
    if (revision.rule.kind === "after_last") continue;
    const earlier = earlierDoses(input, revision, today, result.remove);
    const wanted = daySlots(revision.rule, timeZone, today).map((occurrence) =>
      plannedAt(revision, timeZone, occurrence),
    );
    const pairs = pairSlots(input, revision, today, earlier, wanted);
    const removed = new Set(earlier.filter((dose) => !settled(dose)));
    for (const planned of wanted) {
      const dose = pairs.get(planned);
      if (dose && settled(dose)) continue;
      if (stopped(input.stops, planned.dueAt)) continue;
      if (dose) {
        removed.delete(dose);
        if (!canMoveTo(dose, planned, input)) continue;
        result.move.push({ dose, to: { ...planned, existing: dose } });
      } else if (planned.dueAt >= revision.effectiveFrom && planned.missedAfter > now) {
        result.insert.push(planned);
      }
    }
    for (const dose of removed) result.remove.push(dose.id);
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
