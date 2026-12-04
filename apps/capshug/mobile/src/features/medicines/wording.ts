import type { Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { formatAmount } from "./amounts.ts";
import { formatDay, type CourseEnd } from "./course.ts";
import type { RunsOut } from "./supply.ts";

export function quantityText(t: Translate, locale: Locale, amount: number, unit: Medicine["unit"]) {
  const number = formatAmount(amount, locale);
  return unit === "count" ? number : `${number} ${t(`unit.${unit}`)}`;
}

export function leftText(t: Translate, locale: Locale, stock: number, unit: Medicine["unit"]) {
  const amount = formatAmount(Math.max(stock, 0), locale);
  return unit === "count"
    ? t("medicines.left", { amount })
    : t("medicines.leftWithUnit", { amount, unit: t(`unit.${unit}`) });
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
    many: "refill.howMany" | "correctStock.howMany";
    much: "refill.howMuch" | "correctStock.howMuch";
  },
) {
  return unit === "count" ? t(keys.many) : t(keys.much, { unit: t(`unit.${unit}`) });
}
