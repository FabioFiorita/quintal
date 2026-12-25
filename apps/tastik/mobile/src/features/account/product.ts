import type { AccountScreenProduct } from "@quintal/auth/mobile";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function useAccountScreenProduct(): AccountScreenProduct {
  const { t } = useLanguage();
  return {
    translate: (key, values) => t(key, values),
    problem: (error) => problemMessage(t, error),
  };
}
