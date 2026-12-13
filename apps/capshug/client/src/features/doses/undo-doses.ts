import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import {
  type UndoRestore,
  placeDoseChanges,
  restoreCachedDoses,
  undoCachedDoses,
} from "./resolved.ts";

export function undoDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...doseChange,
    mutationKey: [...doseChange.mutationKey, "undo"],
    mutationFn: ({ doses }: DoseVersions & { restore?: UndoRestore }) =>
      client.undoDoses({ doses }),
    onMutate: ({ doses, restore }, { client: queryClient }) =>
      undoCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        restore,
      ),
    onSuccess: (changes, _variables, before, { client: queryClient }) =>
      placeDoseChanges(queryClient, before?.medicines, changes),
    onError: (_error, _variables, before, { client: queryClient }) =>
      restoreCachedDoses(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useUndoDoses() {
  return useMutation(undoDosesMutationOptions(useCapshugClient()));
}
