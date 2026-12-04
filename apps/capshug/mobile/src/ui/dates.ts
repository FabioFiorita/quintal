function dayFormat(locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function writeDate(date: string, locale: string) {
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

const dayLength = 86_400_000;

function dayNumber(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / dayLength;
}

export function addDays(date: string, days: number) {
  return new Date((dayNumber(date) + days) * dayLength).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return dayNumber(to) - dayNumber(from);
}

export function writeTime(time: string, locale: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: "UTC" }).format(
    Date.UTC(1970, 0, 1, hours, minutes),
  );
}

export function readTime(text: string) {
  const parts = text
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?:\s*[:h.]\s*(\d{2}))?\s*(?:h|([ap])\.?\s*m?\.?)?$/);
  if (!parts) return null;
  const [, hourText = "", minuteText = "00", half] = parts;
  let hours = Number(hourText);
  const minutes = Number(minuteText);
  if (minutes > 59) return null;
  if (half) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (half === "p" ? 12 : 0);
  }
  if (hours > 23) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function atWallClock(date: string, time = "00:00") {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes).toISOString();
}
