import type { Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { formatAmount } from "./amounts.ts";
import { localDate, writeTime } from "../../ui/dates.ts";
import { formatDay, type CourseEnd } from "./course.ts";
import type { RunsOut } from "./supply.ts";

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

export function leftText(t: Translate, locale: Locale, stock: number, unit: Medicine["unit"]) {
  const left = Math.max(stock, 0);
  const amount = formatAmount(left, locale);
  return unit === "count"
    ? t("medicines.left", { amount })
    : t("medicines.leftWithUnit", { amount, unit: unitWord(t, unit, left) });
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

export function courseEndText(t: Translate, locale: Locale, end: CourseEnd) {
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
      | "courseEnd.stopAtMany";
    much:
      | "refill.howMuch"
      | "correctStock.howMuch"
      | "medicineForm.stockHowMuch"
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
