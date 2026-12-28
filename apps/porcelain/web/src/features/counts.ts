import { countWords, dateWords } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";

export const useCounts = () => countWords(useLanguage());

export const useDates = () => dateWords(useLanguage().locale);
