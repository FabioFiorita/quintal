const decimal = /^\d+(?:[.,]\d+)?$/;

export function readAmount(text: string) {
  const trimmed = text.trim();
  if (!decimal.test(trimmed)) return null;
  return Number(trimmed.replace(",", "."));
}

export function readPriceCents(text: string) {
  const amount = readAmount(text);
  return amount === null ? null : Math.round(amount * 100);
}

export function formatAmount(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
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

export function amountField(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 3, useGrouping: false }).format(
    value,
  );
}
