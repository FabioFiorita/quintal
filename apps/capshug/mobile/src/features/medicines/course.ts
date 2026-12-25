import { daysBetween, lastCourseDayOf, type Medicine } from "@capshug/contracts";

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
  const lastDay = lastCourseDayOf(courseEndsAt, timeZone);
  return { kind: "ends", lastDay, daysLeft: daysBetween(today, lastDay) };
}
