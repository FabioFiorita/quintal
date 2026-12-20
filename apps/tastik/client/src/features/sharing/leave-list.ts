import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { removesItsRow } from "../lists/change-failure.ts";
import { hideCachedList, listKey, restoreHiddenList } from "../lists/keys.ts";
import { refreshSharing, sharingChange } from "./keys.ts";

export function leaveListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    ...removesItsRow,
    mutationFn: (listId: string) => client.leaveList(listId),
    onMutate: (listId, { client: queryClient }) => hideCachedList(queryClient, listId),
    onError: (_error, _listId, before, { client: queryClient }) =>
      restoreHiddenList(queryClient, before),
    onSuccess: (_nothing, listId, _before, { client: queryClient }) =>
      queryClient.removeQueries({ queryKey: listKey(listId) }),
    onSettled: (_nothing, _error, _listId, _before, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useLeaveList() {
  return useMutation(leaveListMutationOptions(useTastikClient()));
}
