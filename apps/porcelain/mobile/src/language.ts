import { translator } from "@porcelain/i18n";
import { createLanguage } from "@quintal/i18n/language";
import { pickLocale } from "@quintal/i18n/locales";
import { useLocales } from "expo-localization";
import { useLook } from "./kept.ts";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export function useChosenLocale() {
  const device = useLocales().map(({ languageTag }) => languageTag);
  const { language = "system" } = useLook() ?? {};
  return language === "system" ? pickLocale(device) : language;
}
