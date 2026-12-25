import { createLanguage } from "@quintal/i18n/language";
import { createDiscardChanges } from "@quintal/ui/mobile";
import { translator } from "@capshug/i18n";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export const useDiscardChanges = createDiscardChanges(useLanguage);
