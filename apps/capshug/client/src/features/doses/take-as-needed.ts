import type { TakeAsNeeded } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { takeAsNeededChange } from "./keys.ts";
import { refreshAfterChanges, undoMedicinesChange } from "../medicines/keys.ts";
import { placeDoseChanges } from "./resolved.ts";

export interface TakeAsNeededVariables {
  readonly medicineId: string;
  readonly dose: TakeAsNeeded;
}

export function takeAsNeededMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...takeAsNeededChange,
    mutationFn: ({ medicineId, dose }: TakeAsNeededVariables) =>
      client.takeAsNeeded(medicineId, dose),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onError: (_error, _variables, before, { client: queryClient }) =>
      undoMedicinesChange(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useTakeAsNeeded() {
  return useMutation(takeAsNeededMutationOptions(useCapshugClient()));
}
