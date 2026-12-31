import { changeOptions, inNoLine } from "@quintal/api/client";
import type { LegacyImportPayload } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { refreshMedicinesAndDays } from "../../refresh.ts";
import { legacyImportKey } from "../../keys.ts";

export function importLegacyDataMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...inNoLine,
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
