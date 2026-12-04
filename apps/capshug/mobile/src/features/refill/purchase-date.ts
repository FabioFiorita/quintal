function dayFormat(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function dateField(date: string, locale: string) {
  return dayFormat(locale).format(Date.parse(`${date}T00:00:00Z`));
}

export function readDate(text: string, locale: string) {
  const numbers = text.trim().match(/^(\d{1,4})\D(\d{1,2})\D(\d{1,4})$/);
  if (!numbers) return null;
  const order = dayFormat(locale)
    .formatToParts(0)
    .map(({ type }) => type)
    .filter((type) => type === "day" || type === "month" || type === "year");
  const parts = Object.fromEntries(order.map((type, index) => [type, Number(numbers[index + 1])]));
  const { year = 0, month = 0, day = 0 } = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1000 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

export function purchasedAt(date: string, today: string) {
  if (date === today) return undefined;
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day, 12).toISOString();
}
