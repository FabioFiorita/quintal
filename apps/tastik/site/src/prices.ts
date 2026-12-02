import type { Locale } from "./copy.ts";

export const samplePrices = { currency: "USD", weekly: 1, yearly: 19, trialDays: 7 } as const;

export function money(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: samplePrices.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function pricing(locale: Locale) {
  const weeksInYear = 52;
  return {
    weekly: money(samplePrices.weekly, locale),
    yearly: money(samplePrices.yearly, locale),
    yearlyByMonth: money(Math.round((samplePrices.yearly / 12) * 100) / 100, locale),
    saving: new Intl.NumberFormat(locale, { style: "percent" }).format(
      1 - samplePrices.yearly / (samplePrices.weekly * weeksInYear),
    ),
    trialDays: samplePrices.trialDays,
  };
}

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
