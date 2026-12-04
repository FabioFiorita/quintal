import {
  changeCachedQuery,
  changesSending,
  restoreCachedQuery,
  settleCachedQuery,
} from "@quintal/api/client";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { AccountPreferences, UpdateAccountPreferences } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { preferencesKey } from "./keys.ts";

const preferencesChange = {
  mutationKey: ["tastik", "preferences-change"],
  scope: { id: "tastik-preferences-change" },
} as const;

export function preferencesQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: preferencesKey,
    queryFn: ({ signal }) => client.preferences(signal),
  });
}

export function usePreferences() {
  return useQuery(preferencesQueryOptions(useTastikClient()));
}

export function updatePreferencesMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...preferencesChange,
    mutationFn: (changes: UpdateAccountPreferences) => client.updatePreferences(changes),
    onMutate: (changes, { client: queryClient }) =>
      changeCachedQuery<AccountPreferences>(queryClient, preferencesKey, (previous) => ({
        ...previous,
        ...changes,
      })),
    onError: (_error, _changes, snapshot, { client: queryClient }) =>
      restoreCachedQuery(queryClient, preferencesKey, snapshot),
    onSuccess: (preferences, _changes, snapshot, { client: queryClient }) => {
      if (changesSending(queryClient, preferencesChange.mutationKey) <= 1) {
        settleCachedQuery(queryClient, preferencesKey, snapshot, preferences);
      }
    },
  });
}

export function useUpdatePreferences() {
  return useMutation(updatePreferencesMutationOptions(useTastikClient()));
}
