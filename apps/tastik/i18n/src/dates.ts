import type { Locale } from "./locales.ts";

export function resetDays(locale: Locale): (timestamp: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (timestamp) => format.format(new Date(timestamp));
}
