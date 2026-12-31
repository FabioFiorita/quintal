import { doseChange, medicineChange } from "../../keys.ts";
import type { Medicine } from "@capshug/contracts";
import { startCachedChange, changeOptions } from "@quintal/api/client";
import { changeCachedMedicine, placeMedicines } from "./cached.ts";
import { reloadsWhenSettled, restoreMedicines } from "../../refresh.ts";

export interface ForeseenChange {
  readonly medicineId: string;
  readonly change: (medicine: Medicine) => Medicine;
}

export function medicineChangeOptions<Variables>(
  send: (variables: Variables) => Promise<Medicine>,
  foresee?: (variables: Variables) => ForeseenChange,
  change: { readonly mutationKey: readonly unknown[] } = medicineChange,
) {
  return changeOptions({
    mutationKey: change.mutationKey,
    scope: doseChange.scope,
    ...reloadsWhenSettled,
    mutationFn: send,
    onMutate: (variables: Variables, { client: queryClient }) => {
      if (!foresee) return startCachedChange(queryClient);
      const { medicineId, change } = foresee(variables);
      return changeCachedMedicine(queryClient, medicineId, change);
    },
    onSuccess: (medicine: Medicine, _variables: Variables, before, { client: queryClient }) =>
      placeMedicines(queryClient, before, [medicine]),
    onError: (_error, _variables: Variables, before, { client: queryClient }) =>
      restoreMedicines(queryClient, before),
  });
}
