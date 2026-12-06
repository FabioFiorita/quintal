import type { Locale } from "./locales.ts";

export const prices = {
  en: { currency: "USD", yearly: 14.99, monthly: 2.99 },
  "pt-BR": { currency: "BRL", yearly: 59.9, monthly: 14.9 },
} as const satisfies Record<Locale, { currency: string; yearly: number; monthly: number }>;

export function pricing(locale: Locale) {
  const { currency, yearly, monthly } = prices[locale];
  const money = new Intl.NumberFormat(locale, { style: "currency", currency });
  return { yearly: money.format(yearly), monthly: money.format(monthly) };
}
