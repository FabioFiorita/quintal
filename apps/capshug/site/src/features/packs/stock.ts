import type { RunsOut } from "@capshug/contracts/rules";
import type { Locale, Translate } from "@capshug/i18n";

function runsOutText(t: Translate, out: RunsOut) {
  switch (out.kind) {
    case "ranOut":
      return t("medicines.ranOut");
    case "today":
      return t("medicines.runsOutToday");
    case "tomorrow":
      return t("medicines.runsOutTomorrow");
    case "inDays":
      return t("medicines.runsOutInDays", { days: out.days });
  }
}

export function moreBoxesText(t: Translate, count: number) {
  return count === 1
    ? t("medicines.moreBoxesOne")
    : t("medicines.moreBoxesMany", { number: count });
}

export function stockText(
  t: Translate,
  locale: Locale,
  { left, runsOut }: { left: number; runsOut: RunsOut | null },
) {
  if (runsOut) return runsOutText(t, runsOut);
  return t("medicines.left", { amount: new Intl.NumberFormat(locale).format(Math.max(left, 0)) });
}
