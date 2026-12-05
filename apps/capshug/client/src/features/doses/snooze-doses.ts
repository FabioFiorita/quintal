import type { SnoozeDoses } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "./keys.ts";
import { refreshAfterChanges, undoMedicinesChange } from "../medicines/keys.ts";
import { placeDoseChanges } from "./resolved.ts";

export function snoozeDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "snooze"],
    mutationFn: (input: SnoozeDoses) => client.snoozeDoses(input),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onError: (_error, _variables, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useSnoozeDoses() {
  return useMutation(snoozeDosesMutationOptions(useCapshugClient()));
}
