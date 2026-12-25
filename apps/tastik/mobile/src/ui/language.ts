import { createLanguage } from "@quintal/i18n/language";
import { createDiscardChanges } from "@quintal/ui/mobile";
import { translator } from "@tastik/i18n";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export const useDiscardChanges = createDiscardChanges(useLanguage);
