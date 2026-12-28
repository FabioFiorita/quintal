import { translator } from "@porcelain/i18n";
import { createLanguage } from "@quintal/i18n/language";

export const { LanguageProvider, useLanguage } = createLanguage(translator);
