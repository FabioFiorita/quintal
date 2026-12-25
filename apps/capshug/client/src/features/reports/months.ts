import type { RhythmMonth } from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { rhythmMonthKey } from "./keys.ts";

export const [, useRhythmMonth] = capshug.query(rhythmMonthKey, (client, signal, month) =>
  client.rhythmMonth(month, signal),
);

async function writeMonthSentences(
  client: CapshugClient,
  month: RhythmMonth,
): Promise<RhythmMonth> {
  if (month.sentences !== null) return month;
  return client.writeMonth(month.month);
}

function writeMonthMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (month: RhythmMonth) => writeMonthSentences(client, month),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written: RhythmMonth, _variables, before, { client: queryClient }) =>
      settleCachedQuery(queryClient, rhythmMonthKey(written.month), before, written),
  });
}

export const useWriteMonth = capshug.change(writeMonthMutationOptions);
