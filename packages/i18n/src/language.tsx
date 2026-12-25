import { createContext, use, type ReactNode } from "react";
import type { Locale } from "./locales.ts";

export function createLanguage<Translate>(translator: (locale: Locale) => Translate) {
  const LanguageContext = createContext<{ locale: Locale; t: Translate } | undefined>(undefined);

  function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
    return <LanguageContext value={{ locale, t: translator(locale) }}>{children}</LanguageContext>;
  }

  function useLanguage() {
    const language = use(LanguageContext);
    if (!language) throw new Error("Wrap the app in LanguageProvider.");
    return language;
  }

  return { LanguageProvider, useLanguage };
}
