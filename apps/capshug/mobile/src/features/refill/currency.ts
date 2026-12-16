import type { Locale } from "@capshug/i18n";
import { getLocales } from "expo-localization";

export function deviceCurrency() {
  return getLocales().find(({ currencyCode }) => currencyCode)?.currencyCode ?? null;
}

export function priceCurrency(currency: string, locale: Locale) {
  return locale === "pt-BR" && currency === "BRL" ? "R$" : currency;
}
