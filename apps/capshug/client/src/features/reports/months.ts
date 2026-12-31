import type { AiPermission } from "@quintal/ai/client";
import { settleCachedQuery, startCachedChange, changeOptions, inNoLine } from "@quintal/api/client";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { rhythmMonthKey } from "../../keys.ts";

export const [, useRhythmMonth] = capshug.query(rhythmMonthKey, (client, signal, month) =>
  client.rhythmMonth(month, signal),
);

function writeMonthMutationOptions(client: CapshugClient, month: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: (permission: AiPermission) => client.writeMonth(month, permission),
    onMutate: (_permission, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written, _permission, before, { client: queryClient }) =>
      settleCachedQuery(queryClient, rhythmMonthKey(month), before, written),
  });
}

export const useWriteMonth = capshug.change(writeMonthMutationOptions);
