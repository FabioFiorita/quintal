import { locales, translator, type Locale, type Translate } from "@capshug/i18n";
import { createContext, use, type ReactNode } from "react";

interface Language {
  locale: Locale;
  t: Translate;
}

const LanguageContext = createContext<Language | undefined>(undefined);

export function pickLocale(languageTags: readonly string[]): Locale {
  for (const tag of languageTags) {
    const exact = locales.find((locale) => locale.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    if (tag.toLowerCase().startsWith("pt")) return "pt-BR";
    if (tag.toLowerCase().startsWith("en")) return "en";
  }
  return "en";
}

export function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LanguageContext value={{ locale, t: translator(locale) }}>{children}</LanguageContext>;
}

export function useLanguage(): Language {
  const language = use(LanguageContext);
  if (!language) throw new Error("Wrap the app in LanguageProvider.");
  return language;
}
