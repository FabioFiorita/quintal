import type { Locale } from "@quintal/i18n/locales";

export function resetDays(locale: Locale): (timestamp: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (timestamp) => format.format(new Date(timestamp));
}

export function calendarDays(locale: Locale): (timestamp: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (timestamp) => format.format(new Date(timestamp));
}
