import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { skipDosesChange } from "./keys.ts";
import {
  placeDoseChanges,
  refreshAfterDoseChange,
  resolveCachedDoses,
  restoreCachedDoses,
} from "./resolved.ts";

export function skipDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...skipDosesChange,
    mutationFn: (input: DoseVersions) => client.skipDoses(input),
    onMutate: ({ doses }, { client: queryClient }) =>
      resolveCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        { status: "skipped" },
      ),
    onSuccess: (changes, _variables, _snapshots, { client: queryClient }) =>
      placeDoseChanges(queryClient, changes),
    onError: (_error, _variables, snapshots, { client: queryClient }) =>
      restoreCachedDoses(queryClient, snapshots),
    onSettled: async (_changes, _error, _variables, _snapshots, { client: queryClient }) =>
      refreshAfterDoseChange(queryClient),
  });
}

export function useSkipDoses() {
  return useMutation(skipDosesMutationOptions(useCapshugClient()));
}
