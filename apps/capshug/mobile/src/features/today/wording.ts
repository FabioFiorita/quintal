import { doseVerb, type Dose, type DoseVerb, type Medicine } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import {
  daysBetween,
  isWeekend,
  localDate,
  wallTimeIn,
  writeDay,
  writeWeekdayName,
} from "../../ui/dates.ts";
import { formatAmount } from "../medicines/amounts.ts";
import { quantityText } from "../medicines/wording.ts";
import { wallTimeOf } from "./clock-time.ts";
import type { LaterGroup } from "./plan.ts";

export interface Clock {
  readonly writeTime: (time: string) => string;
}

export function leftText(t: Translate, left: number) {
  return left === 1 ? t("today.leftOne") : t("today.leftMany", { number: left });
}

export function laterText(t: Translate, clock: Clock, group: LaterGroup) {
  const time = clock.writeTime(group.time);
  const count = group.doses.length;
  return count === 1
    ? t("today.laterOne", { time })
    : t("today.laterMany", { time, number: count });
}

export function dueTime(clock: Clock, dose: Dose) {
  return clock.writeTime(dose.localDue.slice(11));
}

export function nextDoseText(
  t: Translate,
  locale: Locale,
  clock: Clock,
  today: string,
  nextDoseAt: string,
  timeZone: string | undefined,
) {
  const day = localDate(Date.parse(nextDoseAt), timeZone);
  const time = clock.writeTime(wallTimeIn(nextDoseAt, timeZone));
  const days = daysBetween(today, day);
  if (days <= 0) return t("today.nextDoseToday", { time });
  if (days === 1) return t("today.nextDoseTomorrow", { time });
  if (days < 7) {
    const weekday = writeWeekdayName(day, locale);
    return isWeekend(day)
      ? t("today.nextDoseOnWeekend", { day: weekday, time })
      : t("today.nextDoseOnWeekday", { day: weekday, time });
  }
  return t("today.nextDoseOnDate", { day: writeDay(day, locale), time });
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

export function withWillSync(t: Translate, text: string, waiting: boolean) {
  return waiting ? `${text} · ${t("today.willSync")}` : text;
}

export function doneText(t: Translate, clock: Clock, dose: Dose, medicine: Medicine) {
  if (dose.status !== "taken" || dose.takenAt === null) return t("today.skipped");
  const time = clock.writeTime(wallTimeOf(dose.takenAt, dose));
  const context = doseVerb(medicine.form);
  if (dose.timing === "late") return t("today.takenLateAt", { time, context });
  if (dose.timing === "early") return t("today.takenEarlyAt", { time, context });
  return t("today.takenAt", { time, context });
}

export function undoText(
  t: Translate,
  change: {
    readonly status: "taken" | "skipped";
    readonly names: readonly string[];
    readonly verb: DoseVerb;
  },
) {
  const [name] = change.names;
  if (change.names.length === 1 && name !== undefined) {
    return change.status === "taken"
      ? t("today.takenOne", { name, context: change.verb })
      : t("today.skippedOne", { name });
  }
  return t("today.takenMany", { number: change.names.length, context: change.verb });
}
