import type { Locale } from "./locales.ts";

function centDigits(value: number, locale: Locale): 0 | 2 {
  return locale === "en" && Math.round(value * 100) % 100 === 0 ? 0 : 2;
}

export function amountInput(value: number, locale: Locale = "en"): string {
  return value.toLocaleString(locale, {
    useGrouping: false,
    minimumFractionDigits: centDigits(value, locale),
    maximumFractionDigits: 20,
  });
}

export function numbers(locale: Locale, kind?: "amount"): (value: number) => string {
  const formatWith = (minimumFractionDigits: 0 | 2) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits: 2 });
  const plain = formatWith(0);
  const cents = formatWith(2);
  return (value) => {
    const format = kind === "amount" && centDigits(value, locale) === 2 ? cents : plain;
    return format.format(value).replace("-", "−");
  };
}

export function itemPrices(locale: Locale) {
  const number = numbers(locale);
  const money = numbers(locale, "amount");
  return ({ amount, count = 1 }: { amount: number; count?: number | undefined }): string =>
    count === 1 ? money(amount) : `${number(count)} × ${money(amount)}`;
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
    return formats[step]!.format(bytes / 1000 ** step);
  };
}
