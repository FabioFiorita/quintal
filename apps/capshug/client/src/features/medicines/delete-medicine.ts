import type { Medicines } from "@capshug/contracts";
import { changeCachedQuery } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { changeCachedDays, restoreCachedDays, withoutMedicine } from "../doses/resolved.ts";
import {
  deleteMedicineChange,
  forgetMedicine,
  medicinesKey,
  refreshAfterChanges,
  undoMedicinesChange,
} from "./keys.ts";

export function deleteMedicineMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...deleteMedicineChange,
    scope: doseChange.scope,
    mutationFn: (medicineId: string) => client.deleteMedicine(medicineId),
    onMutate: async (medicineId, { client: queryClient }) => {
      const [medicines, { days }] = await Promise.all([
        changeCachedQuery<Medicines>(queryClient, medicinesKey, (listed) =>
          listed.filter(({ id }) => id !== medicineId),
        ),
        changeCachedDays(queryClient, (day) => withoutMedicine(day, medicineId)),
      ]);
      return { medicines, days };
    },
    onSuccess: (_nothing, medicineId, before, { client: queryClient }) =>
      forgetMedicine(queryClient, before?.medicines, medicineId),
    onError: (_error, _medicineId, before, { client: queryClient }) => {
      if (queryClient.isMutating(doseChange) === 0) restoreCachedDays(queryClient, before);
      undoMedicinesChange(queryClient, before?.medicines);
    },
    onSettled: async (_nothing, _error, _medicineId, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useDeleteMedicine() {
  return useMutation(deleteMedicineMutationOptions(useCapshugClient()));
}
