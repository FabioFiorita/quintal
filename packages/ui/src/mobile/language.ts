import { useAppLanguage } from "@quintal/i18n/language";
import type { ScreenWords } from "../locales/index.ts";

export const useScreenLanguage = () => useAppLanguage<ScreenWords>();
