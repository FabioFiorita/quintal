import type { UpdateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, withChanges } from "./items.ts";
import {
  changeCachedList,
  refreshAfterItemChange,
  restoreCachedList,
  updateItemChange,
} from "./keys.ts";

export interface UpdateItemVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly changes: UpdateItem;
}

export function updateItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...updateItemChange,
    mutationFn: ({ listId, itemId, changes }: UpdateItemVariables) =>
      client.updateItem(listId, itemId, changes),
    onMutate: ({ listId, itemId, changes }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        counted({
          ...detail,
          items: detail.items.map((item) =>
            item.id === itemId ? withChanges(item, changes) : item,
          ),
        }),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_item, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function useUpdateItem() {
  return useMutation(updateItemMutationOptions(useTastikClient()));
}
