import type { Locale, Translate } from "@capshug/i18n";

function middleOf(month: string) {
  const [year = 1970, number = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1, 15));
}

export function monthBefore(month: string) {
  const middle = middleOf(month);
  middle.setUTCMonth(middle.getUTCMonth() - 1);
  return middle.toISOString().slice(0, 7);
}

export function monthName(locale: Locale, month: string) {
  return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
    middleOf(month),
  );
}

export function monthTitle(locale: Locale, month: string) {
  const title = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(middleOf(month));
  return title.charAt(0).toLocaleUpperCase(locale) + title.slice(1);
}

export function monthDifference(t: Translate, locale: Locale, month: string, difference: number) {
  const before = monthName(locale, monthBefore(month));
  if (difference === 0) return t("rhythm.sameAsMonth", { month: before });
  const signed = difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`;
  return t("rhythm.fromMonth", { difference: signed, month: before });
}
