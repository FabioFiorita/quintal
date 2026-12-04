import type { Locale } from "./locales.ts";

export function numbers(locale: Locale): (value: number) => string {
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (value) =>
    format
      .formatToParts(value)
      .map((part) => (part.type === "minusSign" ? "−" : part.value))
      .join("");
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
