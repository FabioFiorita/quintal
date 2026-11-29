import { createInstance } from "i18next";
import { createElement, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import en from "./locales/en/finances.ts";
import ptBR from "./locales/pt-BR/finances.ts";

declare module "i18next" {
  interface CustomTypeOptions {
    strictKeyChecks: true;
    strictInterpolationChecks: true;
    keySeparator: false;
    enableSelector: false;
  }

  interface ResourceNamespaceMap {
    finances: typeof en;
  }
}

function preferredLanguage(languages: readonly string[]) {
  for (const language of languages) {
    const base = language.split("-")[0]?.toLowerCase();
    if (base === "pt") return "pt-BR";
    if (base === "en") return "en";
  }
  return "en";
}

export async function createFinancesI18n(languages: readonly string[]) {
  const instance = createInstance();
  await instance.init({
    lng: preferredLanguage(languages),
    fallbackLng: "en",
    ns: ["finances"],
    defaultNS: "finances",
    keySeparator: false,
    resources: { en: { finances: en }, "pt-BR": { finances: ptBR } },
    interpolation: { escapeValue: false },
  });
  return instance;
}

type FinancesI18n = Awaited<ReturnType<typeof createFinancesI18n>>;

export function FinancesI18nProvider({
  i18n,
  children,
}: {
  i18n: FinancesI18n;
  children: ReactNode;
}) {
  return createElement(I18nextProvider, { i18n }, children);
}

export function useFinancesTranslation() {
  const { t, i18n } = useTranslation("finances");
  const locale = i18n.language === "pt-BR" ? "pt-BR" : "en-US";
  return { t, locale } as const;
}
