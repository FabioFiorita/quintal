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
    onMutate: async (changes, { client: queryClient }) => {
      await queryClient.cancelQueries({ queryKey: preferencesKey });
      const previous = queryClient.getQueryData<AccountPreferences>(preferencesKey);
      if (previous) queryClient.setQueryData(preferencesKey, { ...previous, ...changes });
      return { previous };
    },
    onError: (_error, _changes, snapshot, { client: queryClient }) => {
      if (snapshot?.previous) queryClient.setQueryData(preferencesKey, snapshot.previous);
    },
    onSuccess: (preferences, _changes, _snapshot, { client: queryClient }) => {
      if (queryClient.isMutating({ mutationKey: preferencesChange.mutationKey }) <= 1) {
        queryClient.setQueryData(preferencesKey, preferences);
      }
    },
  });
}

export function useUpdatePreferences() {
  return useMutation(updatePreferencesMutationOptions(useTastikClient()));
}
