import { doseVerb, type Dose, type Medicine, type Refill } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { formatPrice, shownStock } from "../medicines/amounts.ts";
import { quantityText } from "../medicines/wording.ts";
import { doneText, doseFacts, dueTime, type Clock } from "../today/wording.ts";

export function doseStatusText(t: Translate, clock: Clock, dose: Dose, medicine: Medicine) {
  const time = dueTime(clock, dose);
  switch (dose.status) {
    case "pending":
      return t("today.dueAt", { time });
    case "late":
      return t("today.lateSince", { time });
    case "missed":
      return t("history.missedAt", { time, context: doseVerb(medicine.form) });
    case "skipped":
      return t("history.skippedAt", { time });
    case "taken":
      return doneText(t, clock, dose, medicine);
  }
}

export function historyDoseFacts(
  t: Translate,
  locale: Locale,
  clock: Clock,
  dose: Dose,
  medicine: Medicine,
) {
  return doseFacts(t, locale, dose, medicine, doseStatusText(t, clock, dose, medicine));
}

export function refillText(t: Translate, locale: Locale, refill: Refill, medicine: Medicine) {
  const amount = quantityText(t, locale, shownStock(refill.quantity), medicine.unit);
  return refill.priceCents === null || refill.currency === null
    ? t("history.bought", { amount })
    : t("history.boughtFor", {
        amount,
        price: formatPrice(refill.priceCents, refill.currency, locale),
      });
}
