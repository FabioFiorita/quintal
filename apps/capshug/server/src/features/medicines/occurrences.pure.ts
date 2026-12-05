export interface DoseTime {
  time: string;
  amount: number;
}

export type RepeatUnit = "day" | "week" | "month" | "year";

export type ScheduleRule =
  | {
      kind: "times";
      startsOn: string;
      times: DoseTime[];
      every: number;
      unit: RepeatUnit;
      weekdays: number[] | null;
      cycle: { onDays: number; offDays: number } | null;
    }
  | { kind: "interval"; startsOn: string; everyHours: number; first: DoseTime }
  | { kind: "after_last"; startsOn: string; everyHours: number; first: DoseTime }
  | { kind: "as_needed"; startsOn: string };

export interface Occurrence {
  at: string;
  time: string;
  amount: number;
}

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string) {
  const known = formatters.get(timeZone);
  if (known) return known;
  const made = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  });
  formatters.set(timeZone, made);
  return made;
}

function wallClock(instant: number, timeZone: string) {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(
    parts.year ?? 1970,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
  );
}

function instantAt(wall: number, timeZone: string) {
  const offsetBefore = wallClock(wall - day, timeZone) - Math.floor((wall - day) / minute) * minute;
  const offsetAfter = wallClock(wall + day, timeZone) - Math.floor((wall + day) / minute) * minute;
  const matches = [offsetBefore, offsetAfter]
    .map((offset) => wall - offset)
    .filter((instant) => wallClock(instant, timeZone) === wall);
  if (matches.length > 0) return Math.min(...matches);
  return wall - offsetBefore;
}

export function dayNumber(date: string) {
  const [year = 1970, month = 1, dayOfMonth = 1] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, dayOfMonth) / day;
}

export function localDay(instant: string, timeZone: string) {
  return Math.floor(wallClock(Date.parse(instant), timeZone) / day);
}

function dateOf(dayValue: number) {
  return new Date(dayValue * day).toISOString().slice(0, 10);
}

export function localDateOf(instant: string, timeZone: string) {
  return dateOf(localDay(instant, timeZone));
}

export function localDueOf(instant: string, timeZone: string) {
  return new Date(wallClock(Date.parse(instant), timeZone)).toISOString().slice(0, 16);
}

export function addDays(date: string, days: number) {
  return dateOf(dayNumber(date) + days);
}

export function startOfDay(date: string, timeZone: string) {
  return new Date(instantAt(dayNumber(date) * day, timeZone)).toISOString();
}

export function wallTimeOn(date: string, time: string, timeZone: string) {
  return new Date(
    instantAt(dayNumber(date) * day + minutesOf(time) * minute, timeZone),
  ).toISOString();
}

export function sameTimeNextDay(instant: string, timeZone: string) {
  return new Date(
    instantAt(wallClock(Date.parse(instant), timeZone) + day, timeZone),
  ).toISOString();
}

function minutesOf(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function calendarOf(dayValue: number) {
  const date = new Date(dayValue * day);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isoWeekday(dayValue: number) {
  return ((((dayValue + 3) % 7) + 7) % 7) + 1;
}

function fallsOn(rule: Extract<ScheduleRule, { kind: "times" }>, start: number, dayValue: number) {
  if (dayValue < start) return false;
  const elapsed = dayValue - start;
  switch (rule.unit) {
    case "day":
      if (rule.cycle) return elapsed % (rule.cycle.onDays + rule.cycle.offDays) < rule.cycle.onDays;
      return elapsed % rule.every === 0;
    case "week": {
      if (!rule.weekdays) return elapsed % (7 * rule.every) === 0;
      const firstMonday = start - (isoWeekday(start) - 1);
      const weeks = Math.floor((dayValue - firstMonday) / 7);
      return weeks % rule.every === 0 && rule.weekdays.includes(isoWeekday(dayValue));
    }
    case "month":
    case "year": {
      const months = rule.unit === "year" ? rule.every * 12 : rule.every;
      const from = calendarOf(start);
      const to = calendarOf(dayValue);
      const apart = (to.year - from.year) * 12 + (to.month - from.month);
      return apart % months === 0 && to.day === Math.min(from.day, daysInMonth(to.year, to.month));
    }
  }
}

function inWindow(from: number, to: number) {
  return (occurrence: { instant: number }) => occurrence.instant >= from && occurrence.instant < to;
}

function finish(found: { instant: number; time: string; amount: number }[]): Occurrence[] {
  return found
    .sort((a, b) => a.instant - b.instant)
    .map(({ instant, time, amount }) => ({ at: new Date(instant).toISOString(), time, amount }));
}

export function occurrencesBetween(
  rule: ScheduleRule,
  timeZone: string,
  from: string,
  to: string,
  lastTakenAt: string | null = null,
): Occurrence[] {
  const start = dayNumber(rule.startsOn);
  const fromInstant = Date.parse(from);
  const toInstant = Date.parse(to);
  switch (rule.kind) {
    case "as_needed":
      return [];
    case "after_last": {
      const instant =
        lastTakenAt === null
          ? instantAt(start * day + minutesOf(rule.first.time) * minute, timeZone)
          : Date.parse(lastTakenAt) + rule.everyHours * hour;
      const wall = wallClock(instant, timeZone);
      const time = new Date(wall).toISOString().slice(11, 16);
      return finish(
        [{ instant, time, amount: rule.first.amount }].filter(inWindow(fromInstant, toInstant)),
      );
    }
    case "interval": {
      const anchor = start * day + minutesOf(rule.first.time) * minute;
      const step = rule.everyHours * hour;
      const firstWall = wallClock(fromInstant, timeZone) - day;
      const lastWall = wallClock(toInstant, timeZone) + day;
      const found = [];
      for (
        let wall = anchor + Math.max(0, Math.floor((firstWall - anchor) / step)) * step;
        wall <= lastWall;
        wall += step
      ) {
        found.push({
          instant: instantAt(wall, timeZone),
          time: new Date(wall).toISOString().slice(11, 16),
          amount: rule.first.amount,
        });
      }
      return finish(found.filter(inWindow(fromInstant, toInstant)));
    }
    case "times": {
      const firstDay = Math.max(start, Math.floor(wallClock(fromInstant, timeZone) / day) - 1);
      const lastDay = Math.floor(wallClock(toInstant, timeZone) / day) + 1;
      const found = [];
      for (let dayValue = firstDay; dayValue <= lastDay; dayValue += 1) {
        if (!fallsOn(rule, start, dayValue)) continue;
        for (const { time, amount } of rule.times) {
          found.push({
            instant: instantAt(dayValue * day + minutesOf(time) * minute, timeZone),
            time,
            amount,
          });
        }
      }
      return finish(found.filter(inWindow(fromInstant, toInstant)));
    }
  }
}

function longestGapInDays(rule: ScheduleRule) {
  switch (rule.kind) {
    case "as_needed":
      return 0;
    case "interval":
    case "after_last":
      return Math.ceil(rule.everyHours / 24) + 1;
    case "times":
      switch (rule.unit) {
        case "day":
          return rule.cycle ? rule.cycle.onDays + rule.cycle.offDays : rule.every;
        case "week":
          return 7 * rule.every;
        case "month":
          return 31 * rule.every;
        case "year":
          return 366 * rule.every;
      }
  }
}

export function nextOccurrence(
  rule: ScheduleRule,
  timeZone: string,
  after: string,
  lastTakenAt: string | null = null,
): Occurrence | null {
  if (rule.kind === "as_needed") return null;
  if (rule.kind === "after_last") {
    const since = lastTakenAt === null ? "0000-01-01T00:00:00.000Z" : after;
    return (
      occurrencesBetween(rule, timeZone, since, "9999-12-31T00:00:00.000Z", lastTakenAt)[0] ?? null
    );
  }
  const searchFrom = Math.max(Date.parse(after), dayNumber(rule.startsOn) * day - day);
  const until = new Date(searchFrom + (longestGapInDays(rule) + 2) * day).toISOString();
  return occurrencesBetween(rule, timeZone, after, until)[0] ?? null;
}
