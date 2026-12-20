import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { keepCachedPeople, refreshSharing, restoreCachedPeople, sharingChange } from "./keys.ts";

export function stopSharingMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    mutationFn: (listId: string) => client.stopSharing(listId),
    onMutate: (listId, { client: queryClient }) =>
      keepCachedPeople(queryClient, listId, {
        member: ({ role }) => role === "owner",
        invitation: () => false,
      }),
    onError: (_error, listId, before, { client: queryClient }) =>
      restoreCachedPeople(queryClient, listId, before),
    onSettled: (_nothing, _error, _listId, _before, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useStopSharing() {
  return useMutation(stopSharingMutationOptions(useTastikClient()));
}
