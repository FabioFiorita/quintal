import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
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

function preferredLanguage(languages: readonly string[]) {
  for (const language of languages) {
    if (/^pt(?:-BR)?$/i.test(language)) return "pt-BR";
    if (/^en(?:-|$)/i.test(language)) return "en";
  }
  return "en";
}

export async function createHelloI18n(languages: readonly string[]) {
  const instance = createInstance();
  await instance.init({
    lng: preferredLanguage(languages),
    fallbackLng: "en",
    keySeparator: false,
    resources: { en: { translation: en }, "pt-BR": { translation: ptBR } },
    interpolation: { escapeValue: false },
  });
  return instance;
}

export type HelloI18n = Awaited<ReturnType<typeof createHelloI18n>>;

export function HelloI18nProvider({ i18n, children }: { i18n: HelloI18n; children: ReactNode }) {
  return createElement(I18nextProvider, { i18n }, children);
}

export function useHelloTranslation() {
  return useTranslation().t;
}
