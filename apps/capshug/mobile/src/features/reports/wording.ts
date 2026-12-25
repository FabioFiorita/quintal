import type {
  DoseVerb,
  Report,
  ReportBucket,
  ReportMedicine,
  ReportOutcomes,
  ReportPeriod,
} from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { calendarDay } from "@capshug/i18n/dates";
import type { ChartPart } from "../../ui/index.ts";

type Outcomes = Pick<ReportOutcomes, "onTime" | "late" | "missed" | "skipped">;

export function isEmptyReport({ outcomes, spending }: Report) {
  return outcomes.total === 0 && outcomes.asNeeded === 0 && spending.length === 0;
}

export const periodLabels = {
  week: "reports.week",
  month: "reports.month",
  six_months: "reports.sixMonths",
  year: "reports.year",
} as const satisfies Record<ReportPeriod, string>;

export const outcomeKinds = [
  { key: "onTime", tone: "selected" },
  { key: "late", tone: "running-low" },
  { key: "missed", tone: "destructive" },
  { key: "skipped", tone: "skipped" },
] as const satisfies readonly {
  key: keyof Outcomes;
  tone: ChartPart["tone"];
}[];

export function outcomeLabel(t: Translate, key: keyof Outcomes, verb: DoseVerb) {
  switch (key) {
    case "onTime":
      return t("reports.onTime");
    case "late":
      return t("reports.late");
    case "missed":
      return t("reports.missed", { context: verb });
    case "skipped":
      return t("reports.skipped");
  }
}

export function outcomeParts(outcomes: Outcomes): ChartPart[] {
  return outcomeKinds.map(({ key, tone }) => ({ value: outcomes[key], tone }));
}

export function outcomesText(
  t: Translate,
  { onTime, late, missed, skipped }: Outcomes,
  verb: DoseVerb,
) {
  return t("reports.outcomes", {
    onTime,
    late,
    missed:
      missed === 1
        ? t("reports.missedOne", { context: verb })
        : t("reports.missedMany", { number: missed, context: verb }),
    skipped:
      skipped === 1 ? t("reports.skippedOne") : t("reports.skippedMany", { number: skipped }),
  });
}

export function nameWithStrength({ name, strength }: Pick<ReportMedicine, "name" | "strength">) {
  return strength ? `${name} ${strength}` : name;
}

export function dosesText(t: Translate, number: number) {
  return number === 1 ? t("reports.dosesOne") : t("reports.dosesMany", { number });
}

export function asNeededText(t: Translate, times: number, verb: DoseVerb) {
  return times === 1
    ? t("reports.asNeededOne", { context: verb })
    : t("reports.asNeededMany", { times, context: verb });
}

function rangeText(t: Translate, locale: Locale, from: string, to: string) {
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
