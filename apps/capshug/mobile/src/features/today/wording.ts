import type { Dose, Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { formatAmount } from "../medicines/amounts.ts";
import { quantityText } from "../medicines/wording.ts";
import { writeTime } from "../../ui/dates.ts";
import { wallTimeOf } from "./clock-time.ts";
import type { LaterGroup } from "./plan.ts";

export function leftText(t: Translate, left: number) {
  return left === 1 ? t("today.leftOne") : t("today.leftMany", { number: left });
}

export function laterText(t: Translate, locale: Locale, group: LaterGroup) {
  const time = writeTime(group.time, locale);
  const count = group.doses.length;
  return count === 1
    ? t("today.laterOne", { time })
    : t("today.laterMany", { time, number: count });
}

export function dueTime(locale: Locale, dose: Dose) {
  return writeTime(dose.localDue.slice(11), locale);
}

export function amountText(t: Translate, locale: Locale, dose: Dose, medicine: Medicine) {
  if (medicine.unit !== "count") return quantityText(t, locale, dose.amount, medicine.unit);
  return dose.amount === 1
    ? null
    : t("today.atOnce", { amount: formatAmount(dose.amount, locale) });
}

export function doseDetail(
  t: Translate,
  locale: Locale,
  dose: Dose,
  medicine: Medicine,
  when: string | null,
) {
  return [when, medicine.strength, amountText(t, locale, dose, medicine), dose.label]
    .filter(Boolean)
    .join(" · ");
}

export function doneText(t: Translate, locale: Locale, dose: Dose) {
  if (dose.status !== "taken" || dose.takenAt === null) return t("today.skipped");
  const time = writeTime(wallTimeOf(dose.takenAt, dose), locale);
  if (dose.timing === "late") return t("today.takenLateAt", { time });
  if (dose.timing === "early") return t("today.takenEarlyAt", { time });
  return t("today.takenAt", { time });
}

export function undoText(
  t: Translate,
  change: { readonly status: "taken" | "skipped"; readonly names: readonly string[] },
) {
  const [name] = change.names;
  if (change.names.length === 1 && name !== undefined) {
    return change.status === "taken"
      ? t("today.takenOne", { name })
      : t("today.skippedOne", { name });
  }
  return t("today.takenMany", { number: change.names.length });
}
