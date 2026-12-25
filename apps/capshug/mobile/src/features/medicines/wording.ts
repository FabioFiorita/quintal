import {
  boxesOf,
  runsOut,
  type Medicine,
  type RunsOut,
  type ScheduleInput,
} from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { formatAmount, shownStock } from "./amounts.ts";
import { localDate, writeTime } from "../../ui/dates.ts";
import { courseEndOf, formatDay, type CourseEnd } from "./course.ts";

function unitWord(t: Translate, unit: Exclude<Medicine["unit"], "count">, amount: number) {
  if (amount === 1 && (unit === "puff" || unit === "drop" || unit === "spray" || unit === "iu")) {
    return t(`unit.${unit}One`);
  }
  return t(`unit.${unit}`);
}

export function quantityText(t: Translate, locale: Locale, amount: number, unit: Medicine["unit"]) {
  const number = formatAmount(amount, locale);
  return unit === "count" ? number : `${number} ${unitWord(t, unit, amount)}`;
}

export function moreBoxesText(t: Translate, count: number) {
  return count === 1
    ? t("medicines.moreBoxesOne")
    : t("medicines.moreBoxesMany", { number: count });
}

type Shape = Pick<Medicine, "form" | "unit">;

const countedForms = ["capsule", "pill", "injection", "patch", "suppository"] as const;

function isCountedForm(form: Medicine["form"]): form is (typeof countedForms)[number] {
  return countedForms.some((counted) => counted === form);
}

export function countedIn(t: Translate, locale: Locale, shape: Shape) {
  return amountWord(t, locale, 2, shape);
}

function amountWord(t: Translate, locale: Locale, amount: number, { form, unit }: Shape) {
  if (unit !== "count") return unitWord(t, unit, amount);
  const one = locale === "pt-BR" ? amount < 2 : amount === 1;
  const noun = isCountedForm(form) ? form : "unit";
  return one ? t(`reportPdf.${noun}One`) : t(`reportPdf.${noun}`);
}

export function leftText(t: Translate, locale: Locale, stock: number, shape: Shape) {
  const left = shownStock(Math.max(stock, 0));
  return t("medicines.amountLeft", {
    amount: formatAmount(left, locale),
    unit: amountWord(t, locale, left, shape),
  });
}

function amountLeftText(
  t: Translate,
  locale: Locale,
  stock: number,
  medicine: Pick<Medicine, "boxSize" | "form" | "unit">,
) {
  const { box, extraBoxes } = boxesOf(stock, medicine.boxSize);
  if (medicine.boxSize === null || extraBoxes > 0) return leftText(t, locale, stock, medicine);
  return t("medicines.amountOfBoxLeft", {
    left: formatAmount(shownStock(Math.max(stock, 0)), locale),
    total: formatAmount(shownStock(box), locale),
    unit: amountWord(t, locale, box, medicine),
  });
}

function runsOutText(t: Translate, runsOut: RunsOut) {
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

function courseEndText(t: Translate, locale: Locale, end: CourseEnd) {
  if (end.kind === "finished") return t("medicines.finished");
  if (end.daysLeft <= 0) return t("medicines.endsToday");
  if (end.daysLeft === 1) return t("medicines.endsTomorrow");
  return t("medicines.endsOn", { date: formatDay(end.lastDay, locale), days: end.daysLeft });
}

export function howMuchLabel(
  t: Translate,
  unit: Medicine["unit"],
  keys: {
    many:
      | "refill.howMany"
      | "correctStock.howMany"
      | "medicineForm.stockHowMany"
      | "medicineForm.boxHowMany"
      | "courseEnd.stopAtMany";
    much:
      | "refill.howMuch"
      | "correctStock.howMuch"
      | "medicineForm.stockHowMuch"
      | "medicineForm.boxHowMuch"
      | "courseEnd.stopAtMuch";
  },
) {
  return unit === "count" ? t(keys.many) : t(keys.much, { unit: t(`unit.${unit}`) });
}

export function doseLabel(t: Translate, unit: Medicine["unit"]) {
  return unit === "count"
    ? t("schedule.dose")
    : t("schedule.doseIn", { unit: unitWord(t, unit, 2) });
}

export function pausedText(
  t: Translate,
  locale: Locale,
  uses24hourClock: boolean | null,
  endsAt: string | null,
) {
  if (endsAt === null) return t("medicines.paused");
  const resumes = new Date(endsAt);
  const date = formatDay(localDate(resumes.getTime()), locale);
  const hours = resumes.getHours();
  const minutes = resumes.getMinutes();
  if (hours === 0 && minutes === 0) return t("medicines.pausedUntil", { date });
  const time = writeTime(
    `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    locale,
    uses24hourClock,
  );
  return t("medicines.pausedUntilTime", { date, time });
}

export interface StockWords {
  readonly amount: string | null;
  readonly notes: readonly string[];
}

export function stockWords(t: Translate, locale: Locale, medicine: Medicine): StockWords {
  if (medicine.stock === null) return { amount: null, notes: [t("medicines.notCounting")] };
  const out = runsOut(medicine);
  if (out?.kind === "ranOut") return { amount: runsOutText(t, out), notes: [] };
  return {
    amount: amountLeftText(t, locale, medicine.stock, medicine),
    notes: out ? [runsOutText(t, out)] : [],
  };
}

export function statusText(
  t: Translate,
  locale: Locale,
  uses24hourClock: boolean | null,
  medicine: Medicine,
  today: string,
  timeZone?: string,
) {
  if (medicine.status === "archived") return t("medicinePage.archived");
  if (medicine.status === "paused") {
    return pausedText(t, locale, uses24hourClock, medicine.pause?.endsAt ?? null);
  }
  const end = courseEndOf(medicine, today, timeZone);
  return end ? courseEndText(t, locale, end) : null;
}

export function doseAmountText(t: Translate, locale: Locale, amount: number, shape: Shape) {
  if (shape.unit !== "count") return quantityText(t, locale, amount, shape.unit);
  return `${formatAmount(amount, locale)} ${amountWord(t, locale, amount, shape)}`;
}

export function listText(t: Translate, items: readonly string[]) {
  if (items.length <= 1) return items.join("");
  return t("reportPdf.list", { rest: items.slice(0, -1).join(", "), last: items.at(-1) ?? "" });
}

export function weekdayText(locale: Locale, day: number) {
  return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(
    Date.UTC(2024, 0, day),
  );
}

type TimesSchedule = Extract<ScheduleInput, { kind: "times" }>;

export function repeatText(t: Translate, locale: Locale, schedule: TimesSchedule) {
  let text: string =
    schedule.every === 1
      ? t(`reportPdf.every.${schedule.unit}`)
      : t(`reportPdf.every.${schedule.unit}s`, { every: schedule.every });
  if (schedule.weekdays) {
    const days = listText(
      t,
      schedule.weekdays.map((day) => weekdayText(locale, day)),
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
  writeClock: (time: string) => string,
  schedule: ScheduleInput,
  medicine: Pick<Medicine, "form" | "unit">,
) {
  const at = (time: string, amount: number) =>
    `${writeClock(time)} (${doseAmountText(t, locale, amount, medicine)})`;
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
      return `${text} (${doseAmountText(t, locale, schedule.first.amount, medicine)})${label}`;
    }
    case "as_needed":
      return `${t("schedule.kind.as_needed")}${label}`;
  }
}
