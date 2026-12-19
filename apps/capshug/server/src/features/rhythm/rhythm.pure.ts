import { addDays } from "../medicines/occurrences.pure.ts";
import type { ReportMedicineFacts, SettledDose } from "../reports/report.pure.ts";

export const rhythmCalendarDays = 84;
export const monthComparisonMinimumDoses = 10;

export type DayCompleteness = "all" | "some" | "none" | "nothingDue";

export interface RhythmDay {
  date: string;
  due: number;
  taken: number;
  completeness: DayCompleteness;
}

export interface RhythmMedicine {
  medicineId: string;
  name: string;
  color: ReportMedicineFacts["color"];
  onTimePercent: number;
  difference: number | null;
}

export interface Rhythm {
  today: string;
  timeZone: string | null;
  countsFrom: string | null;
  streak: { current: number; longest: number };
  onTimePercent: number | null;
  takenTotal: number;
  calendar: RhythmDay[];
  months: MonthSpans & { byMedicine: RhythmMedicine[] };
}

export interface DateSpan {
  fromDate: string;
  toDate: string;
}

export interface MonthSpans {
  thisMonth: DateSpan;
  lastMonth: DateSpan;
}

function shiftMonth(date: string, months: number) {
  const [year = 1970, month = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}

export function monthSpans(today: string): MonthSpans {
  const thisFrom = shiftMonth(today, 0);
  const lastFrom = shiftMonth(today, -1);
  const lastDay = addDays(thisFrom, -1);
  const sameDay = addDays(lastFrom, Number(today.slice(8, 10)) - 1);
  return {
    thisMonth: { fromDate: thisFrom, toDate: today },
    lastMonth: { fromDate: lastFrom, toDate: sameDay < lastDay ? sameDay : lastDay },
  };
}

function isScheduled(dose: SettledDose) {
  return dose.outcome !== "asNeeded";
}

function isTaken(dose: SettledDose) {
  return dose.outcome === "onTime" || dose.outcome === "late" || dose.outcome === "asNeeded";
}

function completenessOf(due: number, taken: number): DayCompleteness {
  if (due === 0) return "nothingDue";
  if (taken === due) return "all";
  return taken === 0 ? "none" : "some";
}

export function rhythmCalendar(doses: readonly SettledDose[], today: string): RhythmDay[] {
  const counts = new Map<string, { due: number; taken: number }>();
  for (const dose of doses) {
    if (!isScheduled(dose)) continue;
    const day = counts.get(dose.date) ?? { due: 0, taken: 0 };
    day.due += 1;
    if (isTaken(dose)) day.taken += 1;
    counts.set(dose.date, day);
  }
  return Array.from({ length: rhythmCalendarDays }, (_, index) => {
    const date = addDays(today, index - rhythmCalendarDays + 1);
    const { due, taken } = counts.get(date) ?? { due: 0, taken: 0 };
    return { date, due, taken, completeness: completenessOf(due, taken) };
  });
}

interface Share {
  total: number;
  onTime: number;
}

function onTimePercentOf({ total, onTime }: Share) {
  return total === 0 ? null : Math.round((onTime / total) * 100);
}

export function onTimeShare(doses: readonly SettledDose[]) {
  const scheduled = doses.filter(isScheduled);
  return onTimePercentOf({
    total: scheduled.length,
    onTime: scheduled.filter(({ outcome }) => outcome === "onTime").length,
  });
}

export function takenCount(doses: readonly SettledDose[]) {
  return doses.filter(isTaken).length;
}

function sharesIn(doses: readonly SettledDose[], { fromDate, toDate }: DateSpan) {
  const shares = new Map<string, Share>();
  for (const dose of doses) {
    if (!isScheduled(dose) || dose.date < fromDate || dose.date > toDate) continue;
    const share = shares.get(dose.medicineId) ?? { total: 0, onTime: 0 };
    share.total += 1;
    if (dose.outcome === "onTime") share.onTime += 1;
    shares.set(dose.medicineId, share);
  }
  return shares;
}

export function monthAgainstMonth(
  doses: readonly SettledDose[],
  spans: MonthSpans,
  medicines: readonly Pick<ReportMedicineFacts, "medicineId" | "name" | "color">[],
): RhythmMedicine[] {
  const thisMonth = sharesIn(doses, spans.thisMonth);
  const lastMonth = sharesIn(doses, spans.lastMonth);
  return medicines
    .flatMap(({ medicineId, name, color }): RhythmMedicine[] => {
      const now = thisMonth.get(medicineId);
      const onTimePercent = now ? onTimePercentOf(now) : null;
      if (onTimePercent === null) return [];
      const before = lastMonth.get(medicineId);
      const earlier =
        before && before.total >= monthComparisonMinimumDoses ? onTimePercentOf(before) : null;
      return [
        {
          medicineId,
          name,
          color,
          onTimePercent,
          difference: earlier === null ? null : onTimePercent - earlier,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
        a.medicineId.localeCompare(b.medicineId),
    );
}
