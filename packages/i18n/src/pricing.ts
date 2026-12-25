import type { Locale } from "./locales.ts";

interface PlanPrices {
  currency: string;
  yearly: number;
  monthly: number;
}

export function createPricing(prices: Record<Locale, PlanPrices>) {
  return (locale: Locale) => {
    const { currency, yearly, monthly } = prices[locale];
    const money = new Intl.NumberFormat(locale, { style: "currency", currency });
    return {
      yearly: money.format(yearly),
      monthly: money.format(monthly),
      yearlyPerMonth: money.format(Math.round((yearly / 12) * 100) / 100),
    };
  };
}
