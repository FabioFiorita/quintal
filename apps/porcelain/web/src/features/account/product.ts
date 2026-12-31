import { accountFailureWord } from "@porcelain/client";
import type { WebAccountScreenProduct } from "@quintal/auth/web";
import { useLanguage } from "@/language.tsx";

export function useAccountProduct(): WebAccountScreenProduct {
  const { t } = useLanguage();
  return {
    translate: (key, values) => t(key, values),
    problem: (error) => t(accountFailureWord(error)),
  };
}
