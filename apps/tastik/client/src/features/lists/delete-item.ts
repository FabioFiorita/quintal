import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted } from "./items.ts";
import { changeCachedList, itemChange, refreshAfterItemChange, restoreCachedList } from "./keys.ts";

export interface DeleteItemVariables {
  readonly listId: string;
  readonly itemId: string;
}

export function deleteItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, itemId }: DeleteItemVariables) => client.deleteItem(listId, itemId),
    onMutate: ({ listId, itemId }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        counted({ ...detail, items: detail.items.filter((item) => item.id !== itemId) }),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_nothing, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function useDeleteItem() {
  return useMutation(deleteItemMutationOptions(useTastikClient()));
}
