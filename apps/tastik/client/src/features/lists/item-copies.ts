import { costOf, type Item } from "@tastik/contracts";
import { numbers, type Locale, type Translate } from "@tastik/i18n";

function valueToCopy(locale: Locale, item: Item) {
  if (item.kind === "stepper") return numbers(locale)(item.count);
  return item.kind === "calculator" ? numbers(locale, "amount")(costOf(item)) : null;
}

export function itemCopies(t: Translate, locale: Locale, item: Item) {
  return [
    { label: t("item.copyName"), text: item.name },
    { label: t("item.copyNotes"), text: item.notes },
    { label: t("item.copyLink"), text: item.url },
    { label: t("item.copyValue"), text: valueToCopy(locale, item) },
  ].flatMap(({ label, text }) => (text ? [{ label, text }] : []));
}
