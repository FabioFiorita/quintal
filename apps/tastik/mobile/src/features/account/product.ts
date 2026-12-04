import type { AccountScreenProduct } from "@quintal/auth/mobile";
import { TastikApiError } from "@tastik/client";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

export function useAccountScreenProduct(): AccountScreenProduct {
  const { t } = useLanguage();
  return {
    translate: (key, values) => t(key, values),
    failure: (error) => ({
      code: error instanceof TastikApiError ? error.body.error : undefined,
      message: problemMessage(t, error),
    }),
  };
}
