import type { Locale } from "@quintal/i18n/locales";

export function amountInput(value: number, locale: Locale = "en"): string {
  return value.toLocaleString(locale, {
    useGrouping: false,
    minimumFractionDigits: locale === "en" && Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 20,
  });
}

export function numbers(locale: Locale, kind?: "amount"): (value: number) => string {
  const format = new Intl.NumberFormat(locale, {
    minimumFractionDigits: kind === "amount" ? 2 : 0,
    maximumFractionDigits: kind === "amount" ? 2 : 3,
  });
  return (value) => {
    const text = format.format(value).replace("-", "−");
    return locale === "en" ? text.replace(/\.00$/, "") : text;
  };
}

export function itemPrices(locale: Locale) {
  const number = numbers(locale);
  const money = numbers(locale, "amount");
  return ({ amount, count = 1 }: { amount: number; count?: number | undefined }): string =>
    count === 1 ? money(amount) : `${number(count)} × ${money(amount)}`;
}

export function itemValue(
  locale: Locale,
  {
    kind,
    count = 1,
    amount,
  }: { [Field in "count" | "amount"]?: number | undefined } & { kind?: string | undefined },
): string | undefined {
  if (kind === "stepper") return numbers(locale)(count);
  return amount === undefined ? undefined : itemPrices(locale)({ amount, count });
}

const fileSizeUnits = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

export function fileSizes(locale: Locale): (bytes: number) => string {
  const formats = fileSizeUnits.map(
    (unit) =>
      new Intl.NumberFormat(locale, {
        style: "unit",
        unit,
        unitDisplay: unit === "byte" ? "long" : "short",
        maximumFractionDigits: unit === "byte" || unit === "kilobyte" ? 0 : 1,
      }),
  );
  return (bytes) => {
    const step = Math.min(
      fileSizeUnits.length - 1,
      bytes < 1000 ? 0 : Math.floor(Math.log10(bytes) / 3),
    );
    const size = bytes / 1000 ** step;
    return formats[step]!.format(step < 2 ? Math.round(size) : Math.round(size * 10) / 10);
  };
}
