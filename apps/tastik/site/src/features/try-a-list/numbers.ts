import type { Locale } from "@tastik/i18n";

export function numbers(locale: Locale): (value: number) => string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (value) =>
    format
      .formatToParts(value)
      .map((part) => (part.type === "minusSign" ? "−" : part.value))
      .join("");
}
