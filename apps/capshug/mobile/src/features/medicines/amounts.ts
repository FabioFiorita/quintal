import { readNumber } from "../../ui/numbers.ts";

export function readPriceCents(text: string, locale: string) {
  const amount = readNumber(text, locale);
  return amount === null ? null : Math.round(amount * 100);
}

export function formatAmount(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(value);
}

export function shownStock(stock: number) {
  return Math.round(stock * 100) / 100;
}

export function formatPrice(cents: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

export function priceField(cents: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(cents / 100);
}
