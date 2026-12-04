import type { TakeAsNeeded } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "./keys.ts";
import { medicinesBeforeChange } from "../medicines/keys.ts";
import { placeDoseChanges, refreshAfterDoseChange } from "./resolved.ts";

export interface TakeAsNeededVariables {
  readonly medicineId: string;
  readonly dose: TakeAsNeeded;
}

export function takeAsNeededMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "as-needed"],
    mutationFn: ({ medicineId, dose }: TakeAsNeededVariables) =>
      client.takeAsNeeded(medicineId, dose),
    onMutate: (_variables, { client: queryClient }) => medicinesBeforeChange(queryClient),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before, changes),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterDoseChange(queryClient),
  });
}

export function useTakeAsNeeded() {
  return useMutation(takeAsNeededMutationOptions(useCapshugClient()));
}
