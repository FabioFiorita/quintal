import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "./keys.ts";
import { medicinesBeforeChange } from "../medicines/keys.ts";
import { placeDoseChanges, refreshAfterDoseChange } from "./resolved.ts";

export function undoDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "undo"],
    mutationFn: (input: DoseVersions) => client.undoDoses(input),
    onMutate: (_variables, { client: queryClient }) => medicinesBeforeChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterDoseChange(queryClient),
  });
}

export function useUndoDoses() {
  return useMutation(undoDosesMutationOptions(useCapshugClient()));
}
