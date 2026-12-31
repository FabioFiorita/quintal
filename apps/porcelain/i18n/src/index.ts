import { createTranslator } from "@quintal/i18n";
import { locales, type Locale } from "@quintal/i18n/locales";
import en from "./locales/en/translation.ts";
import ptBR from "./locales/pt-BR/translation.ts";

export type { Locale } from "@quintal/i18n/locales";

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

export const translator = createTranslator({ en, "pt-BR": ptBR });

export const languageChoices = ["system", ...locales] as const;

export const ownLanguageNames = {
  en: "English",
  "pt-BR": "Português (Brasil)",
} as const satisfies Record<Locale, string>;

export type Translate = ReturnType<typeof translator>;
