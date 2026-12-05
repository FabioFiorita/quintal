import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { skipDosesChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import { placeDoseChanges, resolveCachedDoses, restoreCachedDoses } from "./resolved.ts";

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
    onSuccess: (changes, _variables, resolved, { client: queryClient }) =>
      placeDoseChanges(queryClient, resolved?.medicines, changes),
    onError: (_error, _variables, resolved, { client: queryClient }) =>
      restoreCachedDoses(queryClient, resolved),
    onSettled: async (_changes, _error, _variables, _resolved, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useSkipDoses() {
  return useMutation(skipDosesMutationOptions(useCapshugClient()));
}
