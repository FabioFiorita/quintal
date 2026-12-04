import { atWallClock } from "../../ui/dates.ts";

export function purchasedAt(date: string, today: string) {
  return date === today ? undefined : atWallClock(date, "12:00");
}
