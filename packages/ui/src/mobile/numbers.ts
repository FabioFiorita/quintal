export function writeNumber(value: number, locale: string): string {
  return value.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 3 });
}

const plain = /^(\d*)(?:[.,](\d+))?$/;
const grouped = /^([1-9]\d{0,2}([\s.,])\d{3}(?:\2\d{3})*)(?:(?!\2)[.,](\d+))?$/;

function meanings(digits: string, locale: string): number[] {
  if (digits === "") return [];
  const one = plain.exec(digits);
  const thousands = grouped.exec(digits);
  const small = one && Number(`${one[1] || 0}.${one[2] ?? 0}`);
  if (small !== null && writeNumber(small, locale) === digits) return [small];
  const large = thousands && Number(`${thousands[1]!.replace(/\D/g, "")}.${thousands[3] ?? 0}`);
  return [large, small].filter((value) => value !== null);
}

export function numberMeanings(
  text: string,
  locale: string,
  { signed = false }: { signed?: boolean } = {},
): number[] {
  const [, sign = "", digits = ""] = /^([-−+]?)\s*(.*)$/.exec(text.trim()) ?? [];
  if (sign !== "" && !signed) return [];
  return meanings(digits, locale).map((value) => (sign === "" || sign === "+" ? value : -value));
}

export function readNumber(
  text: string,
  locale: string,
  options?: { signed?: boolean },
): number | null {
  const [value, other] = numberMeanings(text, locale, options);
  return value === undefined || other !== undefined ? null : value;
}
