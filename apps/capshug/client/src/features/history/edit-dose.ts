import type { EditDose } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { placeDoseChanges } from "../doses/resolved.ts";
import { refreshAfterChanges, undoMedicinesChange } from "../medicines/keys.ts";

export interface EditDoseVariables {
  readonly doseId: string;
  readonly edit: EditDose;
}

export function editDoseMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "edit"],
    mutationFn: ({ doseId, edit }: EditDoseVariables) => client.editDose(doseId, edit),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onError: (_error, _variables, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useEditDose() {
  return useMutation(editDoseMutationOptions(useCapshugClient()));
}
