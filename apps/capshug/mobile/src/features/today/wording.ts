import {
  daysBetween,
  doseVerb,
  isoWeekday,
  type Dose,
  type DoseVerb,
  type Medicine,
} from "@capshug/contracts";
import { formatAmount } from "@capshug/i18n/medicine-words";
import type { Locale, Translate } from "@capshug/i18n";
import { weekdayName } from "@capshug/i18n/dates";
import { localDate, wallTimeIn, writeDay } from "../../ui/dates.ts";
import { quantityText } from "../medicines/wording.ts";
import { wallTimeOf } from "./clock-time.ts";
import type { LaterGroup } from "./plan.ts";
import type { Details } from "../../ui/index.ts";

export interface Clock {
  readonly writeTime: (time: string) => string;
}

export function laterCount(t: Translate, group: LaterGroup) {
  const count = group.doses.length;
  return count === 1 ? t("today.laterOne") : t("today.laterMany", { number: count });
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
    const weekday = weekdayName(locale, isoWeekday(day), "long");
    return isoWeekday(day) > 5
      ? t("today.nextDoseOnWeekend", { day: weekday, time })
      : t("today.nextDoseOnWeekday", { day: weekday, time });
  }
  return t("today.nextDoseOnDate", { day: writeDay(day, locale), time });
}

function amountText(t: Translate, locale: Locale, dose: Dose, medicine: Medicine) {
  if (medicine.unit !== "count") return quantityText(t, locale, dose.amount, medicine);
  return dose.amount === 1
    ? null
    : t("today.atOnce", { amount: formatAmount(dose.amount, locale) });
}

export function doseFacts(
  t: Translate,
  locale: Locale,
  dose: Dose,
  medicine: Medicine,
  when: string | null,
): Details {
  return { text: when, value: amountText(t, locale, dose, medicine), note: dose.label };
}

export function spokenRow(medicine: Medicine, facts: readonly (string | null | undefined)[] = []) {
  return [medicine.name, medicine.strength, ...facts].filter(Boolean).join(", ");
}

export function doneText(
  t: Translate,
  clock: Clock,
  dose: Dose,
  medicine: Medicine,
  timeZone?: string | null,
) {
  if (dose.status !== "taken" || dose.takenAt === null) return t("today.skipped");
  const time = clock.writeTime(wallTimeOf(dose.takenAt, dose, timeZone));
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
    readonly other?: string;
  },
) {
  const [name] = change.names;
  const { other: person } = change;
  if (change.names.length === 1 && name !== undefined && person !== undefined) {
    return change.status === "taken"
      ? t("today.takenOneFor", { person, name, context: change.verb })
      : t("today.skippedOneFor", { person, name });
  }
  if (change.names.length === 1 && name !== undefined) {
    return change.status === "taken"
      ? t("today.takenOne", { name, context: change.verb })
      : t("today.skippedOne", { name });
  }
  return t("today.takenMany", { number: change.names.length, context: change.verb });
}
