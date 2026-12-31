import { countWords, dateWords } from "@porcelain/client";
import { useLocale } from "@quintal/i18n/language";
import { useLanguage } from "../ui/index.ts";

export const useCounts = () => countWords(useLanguage());
export const useDates = () => dateWords(useLocale());
