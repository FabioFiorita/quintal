import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { UpdateListPreferences } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { changeCachedList, listChange, restoreCachedList } from "./keys.ts";

export interface UpdateListPreferencesVariables {
  readonly listId: string;
  readonly changes: UpdateListPreferences;
}

export function updateListPreferencesMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: ({ listId, changes }: UpdateListPreferencesVariables) =>
      client.updateListPreferences(listId, changes),
    onMutate: ({ listId, changes }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) => ({
        ...detail,
        preferences: { ...detail.preferences, ...changes },
      })),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
  });
}

export function useUpdateListPreferences() {
  return useMutation(updateListPreferencesMutationOptions(useTastikClient()));
}
