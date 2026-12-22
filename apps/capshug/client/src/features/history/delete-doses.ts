import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";

export function deleteDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "delete"],
    mutationFn: (input: DoseVersions) => client.deleteDoses(input),
    onSettled: (_changes, _error, _variables, _nothing, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useDeleteDoses() {
  return useMutation(deleteDosesMutationOptions(useCapshugClient()));
}
