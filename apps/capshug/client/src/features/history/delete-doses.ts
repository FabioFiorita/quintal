import type { DoseVersions } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { placeDoseChanges } from "../doses/resolved.ts";
import { refreshAfterChanges, undoMedicinesChange } from "../medicines/keys.ts";

export function deleteDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "delete"],
    mutationFn: (input: DoseVersions) => client.deleteDoses(input),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onError: (_error, _variables, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useDeleteDoses() {
  return useMutation(deleteDosesMutationOptions(useCapshugClient()));
}
