import { monthBefore } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { monthName } from "@capshug/i18n/dates";

export function monthTitle(locale: Locale, month: string) {
  const title = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.parse(`${month}-15T00:00:00Z`));
  return title.charAt(0).toLocaleUpperCase(locale) + title.slice(1);
}

export function signed(difference: number) {
  return difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`;
}

export function monthDifference(t: Translate, locale: Locale, month: string, difference: number) {
  const before = monthName(locale, monthBefore(month));
  if (difference === 0) return t("rhythm.sameAsMonth", { month: before });
  return t("rhythm.fromMonth", { difference: signed(difference), month: before });
}
