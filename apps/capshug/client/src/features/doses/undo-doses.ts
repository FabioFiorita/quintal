import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import { CapshugApiError } from "../../errors.ts";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { undoDosesChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import { lastRecording } from "./recordings.ts";
import { type UndoRestore, restoreCachedDoses, undoCachedDoses } from "./resolved.ts";

export interface UndoDosesVariables extends DoseVersions {
  readonly restore?: UndoRestore;
}

export function undoDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...undoDosesChange,
    mutationFn: async ({ doses }: UndoDosesVariables, { client: queryClient }) => {
      const recording = lastRecording(queryClient, doses);
      if (recording?.status === "error") return { doses: [], medicines: [] };
      const applied = recording?.data?.applied;
      const recorded = applied ? doses.filter(({ id }) => applied.includes(id)) : doses;
      if (recorded.length === 0) throw new CapshugApiError(409, { error: "dose_changed" });
      return client.undoDoses({ doses: recorded });
    },
    onMutate: ({ doses, restore }, { client: queryClient }) =>
      undoCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        restore,
        lastRecording(queryClient, doses)?.context?.medicines?.previous,
      ),
    onError: (_error, _variables, before, { client: queryClient }) =>
      restoreCachedDoses(queryClient, before),
    onSettled: async (_changes, _error, _variables, _before, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useUndoDoses() {
  return useMutation(undoDosesMutationOptions(useCapshugClient()));
}
