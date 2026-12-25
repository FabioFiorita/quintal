import { boxesOf, runsOut, type Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { amountWord, amountWords, formatAmount, runsOutText } from "@capshug/i18n/medicine-words";
import { shownStock } from "./amounts.ts";
import { calendarDay, writeTime } from "@capshug/i18n/dates";
import { localDate, wallTimeIn } from "../../ui/dates.ts";
import { courseEndOf, type CourseEnd } from "./course.ts";

type Shape = Pick<Medicine, "form" | "unit">;

export function quantityText(t: Translate, locale: Locale, amount: number, shape: Shape) {
  return shape.unit === "count"
    ? formatAmount(amount, locale)
    : amountWords(t, locale, amount, shape);
}

export function countedIn(t: Translate, locale: Locale, shape: Shape) {
  return amountWord(t, locale, 2, shape);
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

function courseEndText(t: Translate, locale: Locale, end: CourseEnd) {
  if (end.kind === "finished") return t("medicines.finished");
  if (end.daysLeft <= 0) return t("medicines.endsToday");
  if (end.daysLeft === 1) return t("medicines.endsTomorrow");
  return t("medicines.endsOn", { date: calendarDay(locale, end.lastDay), days: end.daysLeft });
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
  return unit === "count" ? t(keys.many) : t(keys.much, { unit: t(`widget.unit.${unit}`) });
}

export function doseLabel(t: Translate, unit: Medicine["unit"]) {
  return unit === "count"
    ? t("schedule.dose")
    : t("schedule.doseIn", { unit: t(`widget.unit.${unit}`) });
}

export function pausedText(
  t: Translate,
  locale: Locale,
  uses24hourClock: boolean | null,
  endsAt: string | null,
) {
  if (endsAt === null) return t("medicines.paused");
  const resumesAt = wallTimeIn(endsAt);
  const date = calendarDay(locale, localDate(Date.parse(endsAt)));
  if (resumesAt === "00:00") return t("medicines.pausedUntil", { date });
  const time = writeTime(locale, resumesAt, uses24hourClock);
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
