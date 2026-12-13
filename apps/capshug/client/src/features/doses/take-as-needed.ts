import type { TakeAsNeeded } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { takeAsNeededChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import {
  changeCachedDays,
  placeDoseChanges,
  restoreCachedDoses,
  withAsNeededTaken,
} from "./resolved.ts";

export interface TakeAsNeededVariables {
  readonly medicineId: string;
  readonly dose: TakeAsNeeded & { readonly takenAt: string };
}

export function takeAsNeededMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...takeAsNeededChange,
    mutationFn: ({ medicineId, dose }: TakeAsNeededVariables) =>
      client.takeAsNeeded(medicineId, dose),
    onMutate: ({ medicineId, dose }, { client: queryClient }) =>
      changeCachedDays(
        queryClient,
        (day) =>
          withAsNeededTaken(day, {
            id: dose.id,
            medicineId,
            amount: dose.amount,
            takenAt: dose.takenAt,
          }),
        [{ id: dose.id, medicineId, amount: dose.amount }],
      ),
    onSuccess: (changes, _variables, changed, { client: queryClient }) =>
      placeDoseChanges(queryClient, changed?.medicines, changes),
    onError: (_error, _variables, changed, { client: queryClient }) =>
      restoreCachedDoses(queryClient, changed),
    onSettled: async (_changes, _error, _variables, _changed, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useTakeAsNeeded() {
  return useMutation(takeAsNeededMutationOptions(useCapshugClient()));
}
