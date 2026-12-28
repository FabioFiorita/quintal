import { createTranslator } from "@quintal/i18n";
import en from "./locales/en/translation.ts";
import ptBR from "./locales/pt-BR/translation.ts";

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

export type Translate = ReturnType<typeof translator>;
