import type { ReportBucket, ReportOutcomes, ReportPeriod } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import type { ChartPart } from "../../ui/index.ts";

type Outcomes = Pick<ReportOutcomes, "onTime" | "late" | "missed" | "skipped">;

export const periodLabels = {
  week: "reports.week",
  month: "reports.month",
  six_months: "reports.sixMonths",
  year: "reports.year",
} as const satisfies Record<ReportPeriod, string>;

export const outcomeKinds = [
  { key: "onTime", label: "reports.onTime", tone: "primary" },
  { key: "late", label: "reports.late", tone: "running-low" },
  { key: "missed", label: "reports.missed", tone: "destructive" },
  { key: "skipped", label: "reports.skipped", tone: "quiet" },
] as const satisfies readonly {
  key: keyof Outcomes;
  label: string;
  tone: ChartPart["tone"];
}[];

export function outcomeParts(outcomes: Outcomes): ChartPart[] {
  return outcomeKinds.map(({ key, tone }) => ({ value: outcomes[key], tone }));
}

export function outcomesText(t: Translate, { onTime, late, missed, skipped }: Outcomes) {
  return t("reports.outcomes", { onTime, late, missed, skipped });
}

export function dosesText(t: Translate, number: number) {
  return number === 1 ? t("reports.dosesOne") : t("reports.dosesMany", { number });
}

export function asNeededText(t: Translate, times: number) {
  return times === 1 ? t("reports.asNeededOne") : t("reports.asNeededMany", { times });
}

function calendarDay(locale: Locale, date: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function rangeText(t: Translate, locale: Locale, from: string, to: string) {
  return t("reports.range", { from: calendarDay(locale, from), to: calendarDay(locale, to) });
}

export function bucketText(
  t: Translate,
  locale: Locale,
  period: ReportPeriod,
  { startDate, endDate }: Pick<ReportBucket, "startDate" | "endDate">,
) {
  if (period === "year") {
    return new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${startDate}T00:00:00Z`));
  }
  return startDate === endDate
    ? calendarDay(locale, startDate)
    : rangeText(t, locale, startDate, endDate);
}

export function edgeText(
  locale: Locale,
  period: ReportPeriod,
  timeline: readonly Pick<ReportBucket, "startDate" | "endDate">[],
) {
  const write = (date: string | undefined) => {
    if (date === undefined) return "";
    if (period !== "year") return calendarDay(locale, date);
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));
  };
  return {
    firstLabel: write(timeline.at(0)?.startDate),
    lastLabel: write(period === "year" ? timeline.at(-1)?.startDate : timeline.at(-1)?.endDate),
  };
}
