import { languageChoices, translator } from "@porcelain/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { pickLocale } from "@quintal/i18n/locales";
import { keptIn, useKept } from "./ui/hooks/use-kept.ts";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

const key = "porcelain.language";

const localeOf = (language: (typeof languageChoices)[number]) =>
  language === "system" ? pickLocale(navigator.languages) : language;

export const chosenLocale = () => localeOf(keptIn(key, languageChoices));

export function useLanguageChoice() {
  const [language, chooseLanguage] = useKept(key, languageChoices);
  return { language, chooseLanguage, locale: localeOf(language) };
}
