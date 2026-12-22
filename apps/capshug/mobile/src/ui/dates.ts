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

export function localDate(instant: number, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(instant);
}

export function localTime(instant: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${pad(instant.getHours())}:${pad(instant.getMinutes())}`;
}

export function wallClock(date: string, time = "00:00") {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

function inTimeZone(date: string, time: string, timeZone: string) {
  const wall = Date.parse(`${date}T${time}:00.000Z`);
  const missing = (instant: number) => {
    const shown = wallTimeIn(new Date(instant).toISOString(), timeZone);
    return wall - Date.parse(`${localDate(instant, timeZone)}T${shown}:00.000Z`);
  };
  const near = wall + missing(wall);
  return new Date(near + missing(near)).toISOString();
}

export function atWallClock(date: string, time = "00:00", timeZone?: string) {
  return timeZone ? inTimeZone(date, time, timeZone) : wallClock(date, time).toISOString();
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

export function writeWeekdayName(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(
    Date.parse(`${date}T00:00:00Z`),
  );
}

export function isWeekend(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
}

export function wallTimeIn(instant: string, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(Date.parse(instant));
}

export function laterTime(time: string, hours: number) {
  const [hour = 0, minutes = 0] = time.split(":").map(Number);
  const later = (hour + hours) % 24;
  return `${String(later).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function writeTime(time: string, locale: string, uses24hourClock: boolean | null) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const shape: Intl.DateTimeFormatOptions =
    uses24hourClock === null
      ? { timeStyle: "short" }
      : {
          hour: uses24hourClock || locale === "pt-BR" ? "2-digit" : "numeric",
          minute: "2-digit",
          hourCycle: uses24hourClock ? "h23" : "h12",
        };
  return new Intl.DateTimeFormat(locale, { ...shape, timeZone: "UTC" }).format(
    Date.UTC(1970, 0, 1, hours, minutes),
  );
}
