import type { Locale } from "@quintal/i18n/locales";

function middayOf(date: string) {
  return Date.parse(`${date}T12:00:00Z`);
}

export function calendarDay(locale: Locale, date: string) {
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return format.format(middayOf(date));
}

export function weekdayName(
  locale: Locale,
  isoWeekday: number,
  length: "long" | "short" | "narrow",
) {
  const format = new Intl.DateTimeFormat(locale, { weekday: length, timeZone: "UTC" });
  return format.format(Date.UTC(2024, 0, isoWeekday));
}

export function monthName(locale: Locale, month: string) {
  const format = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
  return format.format(middayOf(`${month}-15`));
}

export function writeTime(locale: Locale, time: string, uses24hourClock: boolean | null) {
  const shape: Intl.DateTimeFormatOptions =
    uses24hourClock === null
      ? { timeStyle: "short" }
      : {
          hour: uses24hourClock || locale === "pt-BR" ? "2-digit" : "numeric",
          minute: "2-digit",
          hourCycle: uses24hourClock ? "h23" : "h12",
        };
  const format = new Intl.DateTimeFormat(locale, { ...shape, timeZone: "UTC" });
  return format.format(Date.parse(`1970-01-01T${time}:00Z`));
}
