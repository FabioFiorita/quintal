import { createInstance, type TFunction } from "i18next";
import en from "./locales/en/translation.ts";
import type { Locale } from "./locales.ts";
import ptBR from "./locales/pt-BR/translation.ts";

export { locales, type Locale } from "./locales.ts";
export { calendarDays, resetDays } from "./dates.ts";
export { organizeCounts } from "./organize.ts";
export { amountInput, fileSizes, itemPrices, numbers } from "./numbers.ts";
export { prices, pricing } from "./prices.ts";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
    strictKeyChecks: true;
    strictInterpolationChecks: true;
    keySeparator: false;
    enableSelector: false;
  }
}

export type TranslationKey = keyof typeof en;
export type Translate = TFunction<"translation">;

export const wording: Readonly<Record<Locale, Readonly<Record<TranslationKey, string>>>> = {
  en,
  "pt-BR": ptBR,
};

const instances = new Map<Locale, Translate>();

export function translator(locale: Locale): Translate {
  const ready = instances.get(locale);
  if (ready) return ready;
  const instance = createInstance();
  void instance.init({
    lng: locale,
    fallbackLng: "en",
    keySeparator: false,
    initAsync: false,
    resources: { en: { translation: en }, "pt-BR": { translation: ptBR } },
    interpolation: { escapeValue: false },
  });
  instances.set(locale, instance.t);
  return instance.t;
}
