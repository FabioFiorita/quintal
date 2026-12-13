import type { LegacyImportPayload } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { refreshMedicinesAndDays } from "../medicines/keys.ts";
import { legacyImportKey } from "./keys.ts";

export function importLegacyDataMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationKey: legacyImportKey,
    mutationFn: (input: LegacyImportPayload) => client.importLegacyData(input),
    onSuccess: async (_result, _input, _context, { client: queryClient }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: legacyImportKey }),
        refreshMedicinesAndDays(queryClient),
      ]);
    },
  });
}

export function useImportLegacyData() {
  return useMutation(importLegacyDataMutationOptions(useCapshugClient()));
}
