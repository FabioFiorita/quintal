import type { Medicine, Schedule } from "./schemas.ts";

const daysPer = { day: 1, week: 7, month: 365.25 / 12, year: 365.25 } as const;

function dailyAmount(schedule: Schedule) {
  switch (schedule.kind) {
    case "times": {
      const perDay = schedule.times.reduce((sum, { amount }) => sum + amount, 0);
      const daysOn = schedule.unit === "week" ? (schedule.weekdays?.length ?? 1) : 1;
      const cycle = schedule.cycle
        ? schedule.cycle.onDays / (schedule.cycle.onDays + schedule.cycle.offDays)
        : 1;
      return (perDay * daysOn * cycle) / (schedule.every * daysPer[schedule.unit]);
    }
    case "interval":
    case "after_last":
      return (schedule.first.amount * 24) / schedule.everyHours;
    case "as_needed":
      return 0;
  }
}

export function dailyUse(schedules: readonly Schedule[]) {
  const total = schedules.reduce((sum, schedule) => sum + dailyAmount(schedule), 0);
  return total > 0 ? total : null;
}

export type Supply = Pick<Medicine, "stock" | "schedules" | "status" | "finished" | "lowStockDays">;

export function daysOfStockLeft({ stock, schedules, status, finished }: Supply) {
  if (stock === null || status !== "active" || finished) return null;
  const perDay = dailyUse(schedules);
  return perDay === null ? null : stock / perDay;
}

export function isRunningLow(medicine: Supply) {
  if (medicine.status !== "active" || medicine.finished) return false;
  if (medicine.stock !== null && medicine.stock <= 0) return true;
  const days = daysOfStockLeft(medicine);
  return days !== null && days < medicine.lowStockDays;
}

export type RunsOut =
  | { readonly kind: "ranOut" }
  | { readonly kind: "today" }
  | { readonly kind: "tomorrow" }
  | { readonly kind: "inDays"; readonly days: number };

export function runsOut(medicine: Supply): RunsOut | null {
  if (medicine.stock !== null && medicine.stock <= 0) return { kind: "ranOut" };
  const days = daysOfStockLeft(medicine);
  if (days === null) return null;
  if (days < 1) return { kind: "today" };
  if (days < 2) return { kind: "tomorrow" };
  return { kind: "inDays", days: Math.floor(days) };
}
