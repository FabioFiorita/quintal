const minute = 60_000;
const day = 24 * 60 * minute;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string | undefined) {
  const known = timeZone === undefined ? undefined : formatters.get(timeZone);
  if (known) return known;
  const made = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (timeZone !== undefined) formatters.set(timeZone, made);
  return made;
}

export function wallClock(instant: number, timeZone: string | undefined) {
  const shown = formatter(timeZone).format(instant).match(/\d+/g) ?? [];
  const [dayOfMonth = 1, month = 1, year = 1970, hours = 0, minutes = 0] = shown.map(Number);
  return Date.UTC(year, month - 1, dayOfMonth, hours, minutes);
}

export function instantOnClock(wall: number, timeZone: string | undefined) {
  const offsetBefore = wallClock(wall - day, timeZone) - Math.floor((wall - day) / minute) * minute;
  const offsetAfter = wallClock(wall + day, timeZone) - Math.floor((wall + day) / minute) * minute;
  const matches = [offsetBefore, offsetAfter]
    .map((offset) => wall - offset)
    .filter((instant) => wallClock(instant, timeZone) === wall);
  if (matches.length > 0) return Math.min(...matches);
  return wall - offsetBefore;
}

export function minutesOf(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function dayNumber(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / day;
}

export function weekdayOfDayNumber(number: number) {
  return ((((number + 3) % 7) + 7) % 7) + 1;
}

export function isoWeekday(date: string) {
  return weekdayOfDayNumber(dayNumber(date));
}

export function addDays(date: string, days: number) {
  return new Date((dayNumber(date) + days) * day).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return dayNumber(to) - dayNumber(from);
}

export function firstDayMonthsAway(date: string, months: number) {
  const [year = 1970, month = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}

export function monthBefore(month: string) {
  return firstDayMonthsAway(month, -1).slice(0, 7);
}

export function localDueOf(instant: string, timeZone: string | undefined) {
  return new Date(wallClock(Date.parse(instant), timeZone)).toISOString().slice(0, 16);
}

export function localDateOf(instant: string, timeZone: string | undefined) {
  return localDueOf(instant, timeZone).slice(0, 10);
}

export function lastCourseDayOf(courseEndsAt: string, timeZone: string | undefined) {
  return localDateOf(new Date(Date.parse(courseEndsAt) - 1).toISOString(), timeZone);
}

export function wallTimeOn(date: string, time: string, timeZone: string | undefined) {
  const wall = dayNumber(date) * day + minutesOf(time) * minute;
  return new Date(instantOnClock(wall, timeZone)).toISOString();
}

export function startOfDay(date: string, timeZone: string) {
  return wallTimeOn(date, "00:00", timeZone);
}

export function sameTimeNextDay(instant: string, timeZone: string) {
  const [date = "", time = ""] = localDueOf(instant, timeZone).split("T");
  return wallTimeOn(addDays(date, 1), time, timeZone);
}
