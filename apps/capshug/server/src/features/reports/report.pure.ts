import type { DoseUnit, MedicineColor, MedicineForm, ScheduleView } from "../medicines/domain.ts";
import { addDays } from "../medicines/occurrences.pure.ts";

export type ReportPeriod = "week" | "month" | "six_months" | "year";
export type Outcome = "onTime" | "late" | "missed" | "skipped" | "asNeeded";

export interface OutcomeCounts {
  onTime: number;
  late: number;
  missed: number;
  skipped: number;
  asNeeded: number;
}

export interface Outcomes extends OutcomeCounts {
  total: number;
  onTimePercent: number | null;
}

export interface DateSpan {
  startDate: string;
  endDate: string;
}

export interface SettledDose {
  medicineId: string;
  date: string;
  time: string;
  outcome: Outcome;
}

export interface PricedRefill {
  medicineId: string;
  date: string;
  priceCents: number;
  currency: string;
}

export interface ReportMedicineFacts {
  medicineId: string;
  name: string;
  strength: string | null;
  color: MedicineColor;
  form: MedicineForm;
  unit: DoseUnit;
  archived: boolean;
  schedules: ScheduleView[];
}

export interface ReportMedicine extends ReportMedicineFacts, Outcomes {}

export interface ReportSpending {
  currency: string;
  totalCents: number;
  byMedicine: { medicineId: string; totalCents: number }[];
  timeline: (DateSpan & { totalCents: number })[];
}

export interface Report {
  period: ReportPeriod;
  medicineId: string | null;
  fromDate: string;
  toDate: string;
  countsFrom: string | null;
  timeZone: string | null;
  outcomes: Outcomes;
  streakDays: number;
  byMedicine: ReportMedicine[];
  timeline: (DateSpan & OutcomeCounts)[];
  spending: ReportSpending[];
}

export const streakLookbackDays = 366;

const dailyDays: Partial<Record<ReportPeriod, number>> = { week: 7, month: 30 };
const weeksInSixMonths = 26;
const monthsInYear = 12;

function firstOfMonth(date: string, monthsBack: number) {
  const [year = 1970, month = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 - monthsBack, 1)).toISOString().slice(0, 10);
}

function earlier(a: string, b: string) {
  return a < b ? a : b;
}

export function reportBuckets(period: ReportPeriod, today: string): DateSpan[] {
  const days = dailyDays[period];
  if (days !== undefined) {
    return Array.from({ length: days }, (_, index) => {
      const date = addDays(today, index - days + 1);
      return { startDate: date, endDate: date };
    });
  }
  if (period === "six_months") {
    return Array.from({ length: weeksInSixMonths }, (_, index) => {
      const endDate = addDays(today, (index - weeksInSixMonths + 1) * 7);
      return { startDate: addDays(endDate, -6), endDate };
    });
  }
  return Array.from({ length: monthsInYear }, (_, index) => {
    const startDate = firstOfMonth(today, monthsInYear - 1 - index);
    const nextMonth = firstOfMonth(addDays(startDate, 31), 0);
    return { startDate, endDate: earlier(addDays(nextMonth, -1), today) };
  });
}

function noOutcomes(): OutcomeCounts {
  return { onTime: 0, late: 0, missed: 0, skipped: 0, asNeeded: 0 };
}

export function outcomesOf(counts: OutcomeCounts): Outcomes {
  const total = counts.onTime + counts.late + counts.missed + counts.skipped;
  return {
    ...counts,
    total,
    onTimePercent: total === 0 ? null : Math.round((counts.onTime / total) * 100),
  };
}

function bucketIndex(buckets: readonly DateSpan[], date: string) {
  return buckets.findIndex(({ startDate, endDate }) => startDate <= date && date <= endDate);
}

export interface DayStreak {
  days: number;
  unbroken: boolean;
}

function streakMarks(doses: readonly SettledDose[]) {
  const days = new Map<string, "good" | "bad">();
  for (const { date, outcome } of doses) {
    if (outcome === "asNeeded") continue;
    if (outcome !== "onTime") days.set(date, "bad");
    else if (days.get(date) !== "bad") days.set(date, "good");
  }
  return days;
}

export function streakBetween(doses: readonly SettledDose[], from: string, to: string): DayStreak {
  const days = streakMarks(doses);
  let count = 0;
  for (let date = to; date >= from; date = addDays(date, -1)) {
    const mark = days.get(date);
    if (mark === "bad") return { days: count, unbroken: false };
    if (mark === "good") count += 1;
  }
  return { days: count, unbroken: true };
}

export function longestStreakRun(doses: readonly SettledDose[]) {
  const marks = [...streakMarks(doses)].sort(([a], [b]) => a.localeCompare(b));
  let longest: string[] = [];
  let run: string[] = [];
  for (const [date, mark] of marks) {
    run = mark === "good" ? [...run, date] : [];
    if (run.length > longest.length) longest = run;
  }
  return longest;
}

export function longestStreak(doses: readonly SettledDose[]) {
  return longestStreakRun(doses).length;
}

function byName(a: ReportMedicineFacts, b: ReportMedicineFacts) {
  return (
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
    a.medicineId.localeCompare(b.medicineId)
  );
}

function spendingIn(
  currency: string,
  refills: readonly PricedRefill[],
  buckets: readonly DateSpan[],
): ReportSpending {
  const own = refills.filter((refill) => refill.currency === currency);
  const perMedicine = new Map<string, number>();
  const timeline = buckets.map((bucket) => ({ ...bucket, totalCents: 0 }));
  for (const { medicineId, date, priceCents } of own) {
    perMedicine.set(medicineId, (perMedicine.get(medicineId) ?? 0) + priceCents);
    const slot = timeline[bucketIndex(buckets, date)];
    if (slot) slot.totalCents += priceCents;
  }
  return {
    currency,
    totalCents: own.reduce((total, { priceCents }) => total + priceCents, 0),
    byMedicine: [...perMedicine.entries()]
      .map(([medicineId, totalCents]) => ({ medicineId, totalCents }))
      .sort((a, b) => b.totalCents - a.totalCents || a.medicineId.localeCompare(b.medicineId)),
    timeline,
  };
}

export interface ReportInput {
  period: ReportPeriod;
  medicineId: string | null;
  today: string;
  timeZone: string | null;
  countsFrom: string | null;
  medicines: readonly ReportMedicineFacts[];
  doses: readonly SettledDose[];
  refills: readonly PricedRefill[];
  streakDays: number;
}

export function buildReport(input: ReportInput): Report {
  const buckets = reportBuckets(input.period, input.today);
  const fromDate = buckets[0]?.startDate ?? input.today;
  const inPeriod = ({ date }: { date: string }) => fromDate <= date && date <= input.today;
  const doses = input.doses.filter(inPeriod);
  const refills = input.refills.filter(inPeriod);
  const overall = noOutcomes();
  const perMedicine = new Map<string, OutcomeCounts>();
  const timeline = buckets.map((bucket) => ({ ...bucket, ...noOutcomes() }));
  for (const { medicineId, date, outcome } of doses) {
    overall[outcome] += 1;
    const own = perMedicine.get(medicineId) ?? noOutcomes();
    own[outcome] += 1;
    perMedicine.set(medicineId, own);
    const slot = timeline[bucketIndex(buckets, date)];
    if (slot) slot[outcome] += 1;
  }
  const refilled = new Set(refills.map(({ medicineId }) => medicineId));
  const shown = input.medicines.filter(
    (medicine) =>
      !medicine.archived ||
      medicine.medicineId === input.medicineId ||
      perMedicine.has(medicine.medicineId) ||
      refilled.has(medicine.medicineId),
  );
  return {
    period: input.period,
    medicineId: input.medicineId,
    fromDate,
    toDate: input.today,
    countsFrom: input.countsFrom,
    timeZone: input.timeZone,
    outcomes: outcomesOf(overall),
    streakDays: input.streakDays,
    byMedicine: [...shown].sort(byName).map((medicine) => ({
      ...medicine,
      ...outcomesOf(perMedicine.get(medicine.medicineId) ?? noOutcomes()),
    })),
    timeline,
    spending: [...new Set(refills.map(({ currency }) => currency))]
      .sort()
      .map((currency) => spendingIn(currency, refills, buckets)),
  };
}
