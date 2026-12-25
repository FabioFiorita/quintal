import { createDiscardChanges, createLanguage } from "@quintal/ui/mobile";
import { translator } from "@tastik/i18n";

export const { LanguageProvider, useLanguage } = createLanguage(translator);

export const useDiscardChanges = createDiscardChanges(useLanguage);
