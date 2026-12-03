import type { CreateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, newItem } from "./items.ts";
import {
  addItemChange,
  changeCachedList,
  refreshAfterItemChange,
  restoreCachedList,
} from "./keys.ts";

export interface CreateItemVariables {
  readonly listId: string;
  readonly item: CreateItem;
}

export function createItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...addItemChange,
    mutationFn: ({ listId, item }: CreateItemVariables) => client.createItem(listId, item),
    onMutate: ({ listId, item }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        detail.items.some((entry) => entry.id === item.id)
          ? detail
          : counted({
              ...detail,
              items: [...detail.items, newItem(detail, item, new Date().toISOString())],
            }),
      ),
    onError: (_error, { listId }, snapshot, { client: queryClient }) =>
      restoreCachedList(queryClient, listId, snapshot),
    onSettled: async (_item, _error, _variables, _snapshot, { client: queryClient }) =>
      refreshAfterItemChange(queryClient),
  });
}

export function useCreateItem() {
  return useMutation(createItemMutationOptions(useTastikClient()));
}
