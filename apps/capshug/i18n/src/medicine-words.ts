import type { Medicine, RunsOut, ScheduleInput } from "@capshug/contracts";
import { stockUnitOf } from "@capshug/contracts/rules";
import { weekdayName } from "./dates.ts";
import type { Locale, Translate } from "./index.ts";

type Counted = Pick<Medicine, "form" | "unit">;
type TimesSchedule = Extract<ScheduleInput, { kind: "times" }>;

export function formatAmount(amount: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(amount);
}

export function amountWord(t: Translate, locale: Locale, amount: number, medicine: Counted) {
  const unit = stockUnitOf(medicine);
  const one = locale === "pt-BR" ? amount < 2 : amount === 1;
  return one ? t(`widget.unit.${unit}One`) : t(`widget.unit.${unit}`);
}

export function amountWords(t: Translate, locale: Locale, amount: number, medicine: Counted) {
  return `${formatAmount(amount, locale)} ${amountWord(t, locale, amount, medicine)}`;
}

export function moreBoxesText(t: Translate, count: number) {
  return count === 1
    ? t("medicines.moreBoxesOne")
    : t("medicines.moreBoxesMany", { number: count });
}

export function runsOutText(t: Translate, runsOut: RunsOut) {
  switch (runsOut.kind) {
    case "ranOut":
      return t("medicines.ranOut");
    case "today":
      return t("medicines.runsOutToday");
    case "tomorrow":
      return t("medicines.runsOutTomorrow");
    case "inDays":
      return t("medicines.runsOutInDays", { days: runsOut.days });
  }
}

export function listText(t: Translate, items: readonly string[]) {
  if (items.length <= 1) return items.join("");
  return t("reportPdf.list", { rest: items.slice(0, -1).join(", "), last: items.at(-1) ?? "" });
}

export function repeatText(t: Translate, locale: Locale, schedule: TimesSchedule) {
  let text: string =
    schedule.every === 1
      ? t(`reportPdf.every.${schedule.unit}`)
      : t(`reportPdf.every.${schedule.unit}s`, { every: schedule.every });
  if (schedule.weekdays) {
    const days = listText(
      t,
      schedule.weekdays.map((day) => weekdayName(locale, day, "short")),
    );
    text = t("reportPdf.onWeekdays", { schedule: text, days });
  }
  if (!schedule.cycle) return text;
  const { onDays, offDays } = schedule.cycle;
  return onDays === 1
    ? t("reportPdf.cycleOne", { schedule: text, offDays })
    : t("reportPdf.cycleMany", { schedule: text, onDays, offDays });
}

export function scheduleText(
  t: Translate,
  locale: Locale,
  writeTime: (time: string) => string,
  schedule: ScheduleInput,
  medicine: Counted,
) {
  const at = (time: string, amount: number) =>
    `${writeTime(time)} (${amountWords(t, locale, amount, medicine)})`;
  const label = schedule.label ? ` — ${schedule.label}` : "";
  switch (schedule.kind) {
    case "times": {
      const times = listText(
        t,
        schedule.times.map(({ time, amount }) => at(time, amount)),
      );
      return `${t("reportPdf.atTimes", { schedule: repeatText(t, locale, schedule), times })}${label}`;
    }
    case "interval": {
      const first = at(schedule.first.time, schedule.first.amount);
      const text =
        schedule.everyHours === 1
          ? t("reportPdf.intervalOne", { first })
          : t("reportPdf.intervalMany", { hours: schedule.everyHours, first });
      return `${text}${label}`;
    }
    case "after_last": {
      const text =
        schedule.everyHours === 1
          ? t("reportPdf.afterLastOne")
          : t("reportPdf.afterLastMany", { hours: schedule.everyHours });
      return `${text} (${amountWords(t, locale, schedule.first.amount, medicine)})${label}`;
    }
    case "as_needed":
      return `${t("schedule.kind.as_needed")}${label}`;
  }
}
