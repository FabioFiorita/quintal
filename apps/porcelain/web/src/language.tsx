import { translator } from "@porcelain/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { locales, pickLocale } from "@quintal/i18n/locales";
import { useKept } from "./ui/hooks/use-kept.ts";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export const languageChoices = ["system", ...locales] as const;

export function useLanguageChoice() {
  const [language, chooseLanguage] = useKept("porcelain.language", languageChoices);
  const locale = language === "system" ? pickLocale(navigator.languages) : language;
  return { language, chooseLanguage, locale };
}
