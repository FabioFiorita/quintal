import type { EditDose } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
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

export const useEditDose = capshug.change(editDoseMutationOptions);
