import type { MoveItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, moved } from "./items.ts";
import { changeCachedList, listKey, refreshLists, restoreCachedList } from "./keys.ts";

export interface MoveItemVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly move: MoveItem;
}

export function moveItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ listId, itemId, move }: MoveItemVariables) =>
      client.moveItem(listId, itemId, move),
    onMutate: ({ listId, itemId, move }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        counted({ ...detail, items: moved(detail.items, itemId, move) }),
      ),
    onSuccess: (detail, { listId }, _snapshot, { client: queryClient }) => {
      queryClient.setQueryData(listKey(listId), detail);
    },
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_detail, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshLists(queryClient),
  });
}

export function useMoveItem() {
  return useMutation(moveItemMutationOptions(useTastikClient()));
}
