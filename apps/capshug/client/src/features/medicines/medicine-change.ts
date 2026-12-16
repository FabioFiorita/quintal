import { doseChange } from "../doses/keys.ts";
import type { Medicine } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import {
  changeCachedMedicine,
  medicineChange,
  placeMedicines,
  refreshAfterChanges,
  undoMedicinesChange,
} from "./keys.ts";

export interface ForeseenChange {
  readonly medicineId: string;
  readonly change: (medicine: Medicine) => Medicine;
}

export function medicineChangeOptions<Variables>(
  send: (variables: Variables) => Promise<Medicine>,
  foresee?: (variables: Variables) => ForeseenChange,
  change: { readonly mutationKey: readonly unknown[] } = medicineChange,
) {
  return mutationOptions({
    mutationKey: change.mutationKey,
    scope: doseChange.scope,
    mutationFn: send,
    onMutate: (variables: Variables, { client: queryClient }) => {
      if (!foresee) return startCachedChange(queryClient);
      const { medicineId, change } = foresee(variables);
      return changeCachedMedicine(queryClient, medicineId, change);
    },
    onSuccess: (medicine: Medicine, _variables: Variables, before, { client: queryClient }) =>
      placeMedicines(queryClient, before, [medicine]),
    onError: (_error, _variables: Variables, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_medicine, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}
