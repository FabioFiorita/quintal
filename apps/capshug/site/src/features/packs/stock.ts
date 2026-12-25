import type { RunsOut } from "@capshug/contracts/rules";
import type { Locale, Translate } from "@capshug/i18n";
import { runsOutText } from "@capshug/i18n/medicine-words";

export function stockText(
  t: Translate,
  locale: Locale,
  { left, runsOut }: { left: number; runsOut: RunsOut | null },
) {
  if (runsOut) return runsOutText(t, runsOut);
  return t("medicines.left", { amount: new Intl.NumberFormat(locale).format(Math.max(left, 0)) });
}
