import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { removesItsRow } from "./change-failure.ts";
import {
  hideCachedList,
  listChange,
  listKey,
  refreshListLater,
  restoreHiddenList,
  settleCachedLists,
  withoutList,
} from "./keys.ts";

export function deleteListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    ...removesItsRow,
    mutationFn: (listId: string) => client.deleteList(listId),
    onMutate: (listId, { client: queryClient }) => hideCachedList(queryClient, listId),
    onError: (_error, listId, before, { client: queryClient }) => {
      restoreHiddenList(queryClient, before);
      refreshListLater(queryClient, listId);
    },
    onSuccess: (_nothing, listId, before, { client: queryClient }) => {
      queryClient.removeQueries({ queryKey: listKey(listId), exact: true });
      settleCachedLists(queryClient, before, withoutList(listId));
      return queryClient.invalidateQueries({ queryKey: v4ActiveListsKey });
    },
  });
}

export function useDeleteList() {
  return useMutation(deleteListMutationOptions(useTastikClient()));
}
