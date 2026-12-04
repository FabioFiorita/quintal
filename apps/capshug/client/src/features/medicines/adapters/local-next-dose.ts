import type { Schedule } from "@capshug/contracts";

type Rule = Schedule extends infer Each
  ? Each extends Schedule
    ? Omit<Each, "id" | "label" | "effectiveFrom">
    : never
  : never;

type TimesRule = Extract<Rule, { kind: "times" }>;

const dayMs = 86_400_000;
const hourMs = 3_600_000;
const longestSearchDays = 3_700;

function wallClock(instant: number, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!);
}

function instantAt(dayNumber: number, time: string, timeZone: string) {
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  const wall = dayNumber * dayMs + hour * hourMs + minute * 60_000;
  const guess = wall - (wallClock(wall, timeZone) - wall);
  return wall - (wallClock(guess, timeZone) - guess);
}

function dayNumberOf(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / dayMs;
}

function isoWeekday(dayNumber: number) {
  return ((dayNumber + 3) % 7) + 1;
}

function fallsOn(rule: TimesRule, day: number) {
  const start = dayNumberOf(rule.startsOn);
  if (day < start) return false;
  const since = day - start;
  const date = new Date(day * dayMs);
  const first = new Date(start * dayMs);
  switch (rule.unit) {
    case "day": {
      if (since % rule.every !== 0) return false;
      const cycle = rule.cycle;
      return !cycle || since % (cycle.onDays + cycle.offDays) < cycle.onDays;
    }
    case "week": {
      const weeks = Math.floor((day - (start - isoWeekday(start) + 1)) / 7);
      if (weeks % rule.every !== 0) return false;
      return (rule.weekdays ?? [isoWeekday(start)]).includes(isoWeekday(day));
    }
    case "month": {
      const months =
        (date.getUTCFullYear() - first.getUTCFullYear()) * 12 +
        date.getUTCMonth() -
        first.getUTCMonth();
      return date.getUTCDate() === first.getUTCDate() && months % rule.every === 0;
    }
    case "year":
      return (
        date.getUTCMonth() === first.getUTCMonth() &&
        date.getUTCDate() === first.getUTCDate() &&
        (date.getUTCFullYear() - first.getUTCFullYear()) % rule.every === 0
      );
  }
}

function nextOccurrence(rule: Rule, timeZone: string, after: number) {
  switch (rule.kind) {
    case "as_needed":
      return null;
    case "interval":
    case "after_last": {
      const first = instantAt(dayNumberOf(rule.startsOn), rule.first.time, timeZone);
      if (first >= after) return first;
      const every = rule.everyHours * hourMs;
      return first + Math.ceil((after - first) / every) * every;
    }
    case "times": {
      const today = Math.floor(wallClock(after, timeZone) / dayMs);
      const from = Math.max(today, dayNumberOf(rule.startsOn));
      for (let day = from; day < from + longestSearchDays * rule.every; day += 1) {
        if (!fallsOn(rule, day)) continue;
        const due = rule.times
          .map(({ time }) => instantAt(day, time, timeZone))
          .find((instant) => instant >= after);
        if (due !== undefined) return due;
      }
      return null;
    }
  }
}

export function localNextDoseAt(
  schedules: readonly { readonly rule: Rule; readonly effectiveFrom: string }[],
  timeZone: string,
  after: string,
  courseEndsAt: string | null,
) {
  const next = schedules
    .map(({ rule, effectiveFrom }) =>
      nextOccurrence(rule, timeZone, Math.max(Date.parse(after), Date.parse(effectiveFrom))),
    )
    .filter((instant) => instant !== null)
    .sort((a, b) => a - b)[0];
  if (next === undefined) return null;
  const at = new Date(next).toISOString();
  return courseEndsAt !== null && at > courseEndsAt ? null : at;
}
