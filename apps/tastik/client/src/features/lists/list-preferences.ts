import { mutationOptions, useMutation } from "@tanstack/react-query";
import { changeCachedQuery, settleCachedQuery } from "@quintal/api/client";
import type { ListDetail, UpdateListPreferences } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, listKey, refreshListLater, reloadIfCancelled } from "./keys.ts";

export interface UpdateListPreferencesVariables {
  readonly listId: string;
  readonly changes: UpdateListPreferences;
}

export function updateListPreferencesMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    scope: { id: "tastik-list-preferences" },
    mutationFn: ({ listId, changes }: UpdateListPreferencesVariables) =>
      client.updateListPreferences(listId, changes),
    onMutate: ({ listId, changes }, { client: queryClient }) => {
      reloadIfCancelled(queryClient, listId);
      return changeCachedQuery<ListDetail>(queryClient, listKey(listId), (detail) => ({
        ...detail,
        preferences: { ...detail.preferences, ...changes },
      }));
    },
    onError: (_error, { listId }, snapshot, { client: queryClient }) => {
      const key = listKey(listId);
      const current = queryClient.getQueryData<ListDetail>(key);
      if (current && snapshot?.previous) {
        settleCachedQuery(queryClient, key, snapshot, {
          ...current,
          preferences: snapshot.previous.preferences,
        });
      }
      refreshListLater(queryClient, listId);
    },
  });
}

export function useUpdateListPreferences() {
  return useMutation(updateListPreferencesMutationOptions(useTastikClient()));
}
