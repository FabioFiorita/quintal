import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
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

export const useDeleteDoses = capshug.change(deleteDosesMutationOptions);
