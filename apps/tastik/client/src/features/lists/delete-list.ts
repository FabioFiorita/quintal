import { v4ActiveListsKey } from "../imports/active-lists.ts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { listChange, listKey, settleCachedLists } from "./keys.ts";

export function deleteListMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...listChange,
    mutationFn: (listId: string) => client.deleteList(listId),
    onMutate: (_listId, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (_nothing, listId, started, { client: queryClient }) => {
      queryClient.removeQueries({ queryKey: listKey(listId), exact: true });
      settleCachedLists(queryClient, started, (lists) => lists.filter(({ id }) => id !== listId));
      return queryClient.invalidateQueries({ queryKey: v4ActiveListsKey });
    },
  });
}

export function useDeleteList() {
  return useMutation(deleteListMutationOptions(useTastikClient()));
}
