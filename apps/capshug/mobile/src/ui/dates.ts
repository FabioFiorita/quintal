import { localDateOf, localDueOf, wallTimeOn } from "@capshug/contracts/rules";

export function localDate(instant: number, timeZone?: string) {
  return localDateOf(new Date(instant).toISOString(), timeZone);
}

export function wallTimeIn(instant: string, timeZone?: string) {
  return localDueOf(instant, timeZone).slice(11);
}

export function atWallClock(date: string, time = "00:00", timeZone?: string) {
  return wallTimeOn(date, time, timeZone);
}

export function phoneDate(date: string, time = "00:00") {
  return new Date(atWallClock(date, time));
}

export function writeDay(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
    Date.parse(`${date}T00:00:00Z`),
  );
}

export function writeWeekday(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(Date.parse(`${date}T00:00:00Z`));
}

export function laterTime(time: string, hours: number) {
  const [hour = 0, minutes = 0] = time.split(":").map(Number);
  const later = (hour + hours) % 24;
  return `${String(later).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
