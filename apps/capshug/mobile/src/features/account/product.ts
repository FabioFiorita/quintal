import { useQueryClient } from "@tanstack/react-query";
import type { AccountScreenProduct } from "@quintal/auth/mobile";
import { CapshugApiError, doseChange } from "@capshug/client";
import { useLanguage } from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

export function useAccountScreenProduct(): AccountScreenProduct {
  const { t } = useLanguage();
  const queries = useQueryClient();
  return {
    translate: (key, values) =>
      key === "signOut.detail" && queries.isMutating({ mutationKey: doseChange.mutationKey }) > 0
        ? t("signOut.unsynced")
        : t(key, values),
    failure: (error) => ({
      code: error instanceof CapshugApiError ? error.body.error : undefined,
      message: problemMessage(t, error),
    }),
  };
}
