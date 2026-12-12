import { addDays, localDateOf, localDueOf, wallTimeOn } from "../medicines/occurrences.pure.ts";
import { longestStreak, type SettledDose } from "../reports/report.pure.ts";
import { chapterFacts, type ChapterFact, type NamedMedicine } from "./chapters.pure.ts";
import { monthComparisonMinimumDoses, type DateSpan } from "./rhythm.pure.ts";

export const monthSummaryTime = "09:00";
export const fewestDosesForSummary = 10;
export const factsPerMonth = 2;

const shownInSummary = new Set<ChapterFact["kind"]>(["longestStreak", "onTimeShare"]);

export interface MonthSummary<Badge extends string = string> {
  month: string;
  due: number;
  onTime: number;
  onTimePercent: number;
  bestStreak: number;
  difference: number | null;
  badges: Badge[];
  facts: ChapterFact[];
}

function firstDayOf(month: string) {
  return `${month}-01`;
}

function shiftMonth(month: string, months: number) {
  const [year = 1970, number = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + months, 1)).toISOString().slice(0, 7);
}

export function monthBefore(month: string) {
  return shiftMonth(month, -1);
}

export function monthDays(month: string): DateSpan {
  return { fromDate: firstDayOf(month), toDate: addDays(firstDayOf(shiftMonth(month, 1)), -1) };
}

export function nextMonthSummaryAt(timeZone: string, now: string) {
  const month = localDateOf(now, timeZone).slice(0, 7);
  const thisMonth = wallTimeOn(firstDayOf(month), monthSummaryTime, timeZone);
  return thisMonth > now
    ? thisMonth
    : wallTimeOn(firstDayOf(shiftMonth(month, 1)), monthSummaryTime, timeZone);
}

export function monthToSummarize(timeZone: string, now: string) {
  const local = localDueOf(now, timeZone);
  const onTheFirst = local.slice(8, 10) === "01";
  const fromNine = local.slice(11, 16) >= monthSummaryTime;
  return onTheFirst && fromNine ? monthBefore(local.slice(0, 7)) : null;
}

function scheduledIn(doses: readonly SettledDose[], { fromDate, toDate }: DateSpan) {
  return doses.filter(
    ({ date, outcome }) => outcome !== "asNeeded" && date >= fromDate && date <= toDate,
  );
}

function onTimeCount(doses: readonly SettledDose[]) {
  return doses.filter(({ outcome }) => outcome === "onTime").length;
}

function percentOf(part: number, whole: number) {
  return Math.round((part / whole) * 100);
}

export function monthSummary<Badge extends string>(
  month: string,
  doses: readonly SettledDose[],
  medicines: readonly NamedMedicine[],
  badges: Badge[],
): MonthSummary<Badge> | null {
  const days = monthDays(month);
  const scheduled = scheduledIn(doses, days);
  if (scheduled.length < fewestDosesForSummary) return null;
  const onTime = onTimeCount(scheduled);
  const onTimePercent = percentOf(onTime, scheduled.length);
  const before = scheduledIn(doses, monthDays(monthBefore(month)));
  const inMonth = doses.filter(({ date }) => date >= days.fromDate && date <= days.toDate);
  return {
    month,
    due: scheduled.length,
    onTime,
    onTimePercent,
    bestStreak: longestStreak(inMonth),
    difference:
      before.length < monthComparisonMinimumDoses
        ? null
        : onTimePercent - percentOf(onTimeCount(before), before.length),
    badges,
    facts: chapterFacts(inMonth, medicines)
      .filter(({ kind }) => !shownInSummary.has(kind))
      .slice(0, factsPerMonth),
  };
}
