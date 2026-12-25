import { createLanguage } from "@quintal/i18n/language";
import { translator } from "@capshug/i18n";

export const { LanguageProvider, useLanguage } = createLanguage(translator);
