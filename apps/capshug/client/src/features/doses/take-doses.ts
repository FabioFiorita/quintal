import type { DoseVersions } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { takeDosesChange } from "./keys.ts";
import { refreshAfterChanges } from "../medicines/keys.ts";
import { placeDoseChanges, resolveCachedDoses, restoreCachedDoses } from "./resolved.ts";

export interface TakeDosesVariables extends DoseVersions {
  readonly takenAt: string;
}

export function takeDosesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...takeDosesChange,
    mutationFn: (input: TakeDosesVariables) => client.takeDoses(input),
    onMutate: ({ doses, takenAt }, { client: queryClient }) =>
      resolveCachedDoses(
        queryClient,
        doses.map(({ id }) => id),
        { status: "taken", takenAt },
      ),
    onSuccess: (changes, _variables, resolved, { client: queryClient }) =>
      placeDoseChanges(queryClient, resolved?.medicines, changes),
    onError: (_error, _variables, resolved, { client: queryClient }) =>
      restoreCachedDoses(queryClient, resolved),
    onSettled: async (_changes, _error, _variables, _resolved, { client: queryClient }) =>
      refreshAfterChanges(queryClient),
  });
}

export function useTakeDoses() {
  return useMutation(takeDosesMutationOptions(useCapshugClient()));
}
