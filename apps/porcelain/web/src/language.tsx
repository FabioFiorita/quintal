import { languageChoices, translator } from "@porcelain/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { pickLocale } from "@quintal/i18n/locales";
import { useKept } from "./ui/hooks/use-kept.ts";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export function useLanguageChoice() {
  const [language, chooseLanguage] = useKept("porcelain.language", languageChoices);
  const locale = language === "system" ? pickLocale(navigator.languages) : language;
  return { language, chooseLanguage, locale };
}
