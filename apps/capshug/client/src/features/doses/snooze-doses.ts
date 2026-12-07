import type { SnoozeDoses } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { snoozeDosesChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import {
  changeCachedDays,
  placeDoseChanges,
  restoreCachedDoses,
  withDosesSnoozed,
} from "./resolved.ts";

export interface SnoozeDosesVariables extends SnoozeDoses {
  readonly snoozedAt: string;
}

const minute = 60_000;

export function snoozeDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...snoozeDosesChange,
    mutationFn: (input: SnoozeDosesVariables) => client.snoozeDoses(input),
    onMutate: ({ doses, minutes, snoozedAt }, { client: queryClient }) =>
      changeCachedDays(queryClient, (day) =>
        withDosesSnoozed(
          day,
          doses.map(({ id }) => id),
          new Date(Date.parse(snoozedAt) + minutes * minute).toISOString(),
        ),
      ),
    onSuccess: (changes, _variables, changed, { client: queryClient }) =>
      placeDoseChanges(queryClient, changed?.medicines, changes),
    onError: (_error, _variables, changed, { client: queryClient }) =>
      restoreCachedDoses(queryClient, changed),
    onSettled: async (_changes, _error, _variables, _changed, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useSnoozeDoses() {
  return useMutation(snoozeDosesMutationOptions(useCapshugClient()));
}
