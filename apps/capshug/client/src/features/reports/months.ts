import type { RhythmMonth } from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { rhythmMonthKey } from "./keys.ts";

export function rhythmMonthQueryOptions(client: CapshugClient, month: string) {
  return queryOptions({
    queryKey: rhythmMonthKey(month),
    queryFn: ({ signal }) => client.rhythmMonth(month, signal),
  });
}

export function useRhythmMonth(month: string) {
  return useQuery(rhythmMonthQueryOptions(useCapshugClient(), month));
}

export async function writeMonthSentences(
  client: CapshugClient,
  month: RhythmMonth,
): Promise<RhythmMonth> {
  if (month.sentences !== null) return month;
  return client.writeMonth(month.month);
}

export function writeMonthMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (month: RhythmMonth) => writeMonthSentences(client, month),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written: RhythmMonth, _variables, before, { client: queryClient }) =>
      settleCachedQuery(queryClient, rhythmMonthKey(written.month), before, written),
  });
}

export function useWriteMonth() {
  return useMutation(writeMonthMutationOptions(useCapshugClient()));
}
