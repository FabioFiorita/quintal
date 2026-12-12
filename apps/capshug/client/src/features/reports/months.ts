import type { ReportLanguage, RhythmMonth } from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import type { AppleModel } from "@quintal/ai/apple";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { writeWithApple } from "./chapters.ts";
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
  apple: AppleModel | undefined,
  month: RhythmMonth,
  language: ReportLanguage,
): Promise<RhythmMonth> {
  if (month.sentences !== null) return month;
  const sentences = await writeWithApple(apple, month.facts, language);
  return client.writeMonth(month.month, { sentences });
}

export interface WriteMonthVariables {
  readonly month: RhythmMonth;
  readonly language: ReportLanguage;
}

export function writeMonthMutationOptions(client: CapshugClient, apple: AppleModel | undefined) {
  return mutationOptions({
    mutationFn: ({ month, language }: WriteMonthVariables) =>
      writeMonthSentences(client, apple, month, language),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written: RhythmMonth, _variables, before, { client: queryClient }) =>
      settleCachedQuery(queryClient, rhythmMonthKey(written.month), before, written),
  });
}

export function useWriteMonth(apple: AppleModel | undefined) {
  return useMutation(writeMonthMutationOptions(useCapshugClient(), apple));
}
