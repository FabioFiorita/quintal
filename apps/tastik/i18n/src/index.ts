import { createTranslator } from "@quintal/i18n";
import type { Locale } from "@quintal/i18n/locales";
import en from "./locales/en/translation.ts";
import ptBR from "./locales/pt-BR/translation.ts";

export type { Translate } from "@quintal/i18n";
export type { Locale } from "@quintal/i18n/locales";
export { calendarDays, resetDays } from "./dates.ts";
export { organizeCounts } from "./organize.ts";
export { amountInput, fileSizes, itemPrices, numbers } from "./numbers.ts";
export { pricing } from "./prices.ts";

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

export const wording: Readonly<Record<Locale, Readonly<Record<TranslationKey, string>>>> = {
  en,
  "pt-BR": ptBR,
};

export const translator = createTranslator(wording);
