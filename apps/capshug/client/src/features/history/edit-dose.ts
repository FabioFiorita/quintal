import type { EditDose } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";

export interface EditDoseVariables {
  readonly doseId: string;
  readonly edit: EditDose;
}

export function editDoseMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "edit"],
    mutationFn: ({ doseId, edit }: EditDoseVariables) => client.editDose(doseId, edit),
    onSettled: (_changes, _error, _variables, _nothing, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useEditDose() {
  return useMutation(editDoseMutationOptions(useCapshugClient()));
}
