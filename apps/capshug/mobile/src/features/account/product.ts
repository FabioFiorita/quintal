import type { AccountScreenProduct } from "@quintal/auth/mobile";
import { CapshugApiError } from "@capshug/client";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

export function useAccountScreenProduct(): AccountScreenProduct {
  const { t } = useLanguage();
  return {
    translate: (key, values) => t(key, values),
    failure: (error) => ({
      code: error instanceof CapshugApiError ? error.body.error : undefined,
      message: problemMessage(t, error),
    }),
  };
}
