import { createLanguage } from "@quintal/i18n/language";
import { translator } from "@tastik/i18n";

export const { LanguageProvider, useLanguage } = createLanguage(translator);
