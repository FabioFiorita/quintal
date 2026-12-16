import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import { CapshugApiError } from "../../errors.ts";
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
    mutationFn: async ({ doses, restore }: DoseVersions & { restore?: UndoRestore }) => {
      if (!restore) return client.undoDoses({ doses });
      const result = await restore.recording.catch(() => undefined);
      if (!result) return { doses: [], medicines: [] };
      const confirmed = doses.filter(({ id }) => result.applied?.includes(id));
      if (!confirmed.length) throw new CapshugApiError(409, { error: "dose_changed" });
      return client.undoDoses({ doses: confirmed });
    },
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
