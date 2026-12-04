import type { Medicine } from "@capshug/contracts";

const dayLength = 86_400_000;

export function localDate(instant: number, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(instant);
}

function dayNumber(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / dayLength;
}

export type CourseEnd =
  | { readonly kind: "finished" }
  | { readonly kind: "ends"; readonly lastDay: string; readonly daysLeft: number };

export function courseEndOf(
  { courseEndsAt, finished }: Pick<Medicine, "courseEndsAt" | "finished">,
  today: string,
  timeZone?: string,
): CourseEnd | null {
  if (finished) return { kind: "finished" };
  if (courseEndsAt === null) return null;
  const lastDay = localDate(Date.parse(courseEndsAt) - 1, timeZone);
  return { kind: "ends", lastDay, daysLeft: dayNumber(lastDay) - dayNumber(today) };
}

export function formatDay(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(Date.parse(`${date}T00:00:00Z`));
}
