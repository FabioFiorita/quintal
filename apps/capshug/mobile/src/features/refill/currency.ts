import { getLocales } from "expo-localization";

export function deviceCurrency() {
  return getLocales().find(({ currencyCode }) => currencyCode)?.currencyCode ?? null;
}
