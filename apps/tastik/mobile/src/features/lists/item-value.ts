import type { NewItem } from "@tastik/contracts";
import { itemPrices, numbers, type Locale } from "@tastik/i18n";

export function itemValue(locale: Locale, item: NewItem) {
  if (item.kind === "stepper") return numbers(locale)(item.count ?? 1);
  if (item.amount === undefined) return undefined;
  return itemPrices(locale)({ amount: item.amount, count: item.count });
}
