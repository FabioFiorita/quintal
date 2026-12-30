import { changeOptions } from "@quintal/api/client";
import { MutationObserver, useQueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik, useTastikClient } from "../../product.ts";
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

export function deleteListMutationOptions(client: TastikClient, onHidden?: () => void) {
  return changeOptions({
    ...listChange,
    ...removesItsRow,
    mutationFn: (listId: string) => client.deleteList(listId),
    onMutate: async (listId, { client: queryClient }) => {
      const before = await hideCachedList(queryClient, listId);
      onHidden?.();
      return before;
    },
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

export const useDeleteList = tastik.change(deleteListMutationOptions);

export function useDeleteOpenList(leave: () => void) {
  const client = useTastikClient();
  const queryClient = useQueryClient();
  return (listId: string) => {
    const removal = new MutationObserver(
      queryClient,
      deleteListMutationOptions(client, () => {
        removal.reset();
        leave();
      }),
    );
    removal.mutate(listId).catch(() => undefined);
  };
}
