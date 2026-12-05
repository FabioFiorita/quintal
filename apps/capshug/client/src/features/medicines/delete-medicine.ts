import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import {
  forgetMedicine,
  medicineChange,
  refreshAfterChanges,
  undoMedicinesChange,
} from "./keys.ts";

export function deleteMedicineMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...medicineChange,
    mutationFn: (medicineId: string) => client.deleteMedicine(medicineId),
    onMutate: (_medicineId, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (_nothing, medicineId, before, { client: queryClient }) =>
      forgetMedicine(queryClient, before, medicineId),
    onError: (_error, _medicineId, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_nothing, _error, _medicineId, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useDeleteMedicine() {
  return useMutation(deleteMedicineMutationOptions(useCapshugClient()));
}
