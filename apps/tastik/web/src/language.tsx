import { translator, type Locale, type Translate } from "@tastik/i18n";
import { createContext, useContext, type ReactNode } from "react";

export function preferredLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    if (/^pt(?:-|$)/i.test(language)) return "pt-BR";
    if (/^en(?:-|$)/i.test(language)) return "en";
  }
  return "en";
}

interface Language {
  locale: Locale;
  t: Translate;
}

const LanguageContext = createContext<Language | undefined>(undefined);

export function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LanguageContext value={{ locale, t: translator(locale) }}>{children}</LanguageContext>;
}

export function useLanguage(): Language {
  const language = useContext(LanguageContext);
  if (!language) throw new Error("Wrap the app in LanguageProvider.");
  return language;
}
