import type { Locale } from "./locales.ts";

export const prices = {
  en: { currency: "USD", yearly: 39.99, weekly: 1.99 },
  "pt-BR": { currency: "BRL", yearly: 149.9, weekly: 9.9 },
} as const satisfies Record<Locale, { currency: string; yearly: number; weekly: number }>;

export function pricing(locale: Locale) {
  const { currency, yearly, weekly } = prices[locale];
  const money = new Intl.NumberFormat(locale, { style: "currency", currency });
  return { yearly: money.format(yearly), weekly: money.format(weekly) };
}
