export function dayAndMonth(locale: string, instant: string, timeZone = "UTC") {
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone });
  return format.format(Date.parse(instant));
}

export function dayMonthAndYear(locale: string, instant: string) {
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return format.format(Date.parse(instant));
}
