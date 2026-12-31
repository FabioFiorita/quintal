import { createContext, use, type ReactNode } from "react";
import type { Locale } from "./locales.ts";
import type { TranslateWords, WordsOfApp } from "./translator.ts";

export type { WordsOfApp };

interface Language<Translate> {
  readonly locale: Locale;
  readonly t: Translate;
}

const LanguageContext = createContext<Language<unknown> | undefined>(undefined);

export function useAppLanguage<Words extends WordsOfApp<Words>>() {
  return useLanguageOf<TranslateWords<Words>>();
}

function useLanguageOf<Translate>() {
  const language = use(LanguageContext);
  if (!language) throw new Error("Wrap the app in LanguageProvider.");
  return language as Language<Translate>;
}

export function useLocale() {
  return useLanguageOf<unknown>().locale;
}

export function createLanguage<Translate>(translator: (locale: Locale) => Translate) {
  function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
    return <LanguageContext value={{ locale, t: translator(locale) }}>{children}</LanguageContext>;
  }

  return { LanguageProvider, useLanguage: useLanguageOf<Translate> };
}
