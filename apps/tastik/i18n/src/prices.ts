import type { Locale } from "./locales.ts";

export const prices = {
  en: { currency: "USD", yearly: 19.99, monthly: 2.99 },
  "pt-BR": { currency: "BRL", yearly: 79.9, monthly: 12.9 },
} as const satisfies Record<Locale, { currency: string; yearly: number; monthly: number }>;

export function pricing(locale: Locale) {
  const { currency, yearly, monthly } = prices[locale];
  const money = new Intl.NumberFormat(locale, { style: "currency", currency });
  return { yearly: money.format(yearly), monthly: money.format(monthly) };
}
