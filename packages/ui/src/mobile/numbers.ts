/** Writes a number the way a field shows it, in the app's language and without thousands marks. */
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

/**
 * What a typed number can mean. A comma and a point are both decimal marks or thousands marks, whatever
 * the app's language, so "1,500" has two meanings and "0,125" has one. What `writeNumber` wrote has one.
 */
export function numberMeanings(
  text: string,
  locale: string,
  { signed = false }: { signed?: boolean } = {},
): number[] {
  const [, sign = "", digits = ""] = /^([-−+]?)\s*(.*)$/.exec(text.trim()) ?? [];
  if (sign !== "" && !signed) return [];
  return meanings(digits, locale).map((value) => (sign === "" || sign === "+" ? value : -value));
}

/** Null when the text isn't a number, or when it can mean two and `NumberField` has to ask. */
export function readNumber(
  text: string,
  locale: string,
  options?: { signed?: boolean },
): number | null {
  const [value, other] = numberMeanings(text, locale, options);
  return value === undefined || other !== undefined ? null : value;
}
