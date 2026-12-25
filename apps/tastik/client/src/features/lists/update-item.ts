import type { Item, UpdateItem } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { checkOfflineV4Change } from "../imports/active-lists.ts";
import { counted, withChanges, withSavedItem } from "./items.ts";
import {
  changeCachedList,
  isLastChangeToItem,
  settleListChange,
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
    onMutate: ({ listId, itemId, changes }, { client: queryClient }) => {
      checkOfflineV4Change(queryClient, client, listId, "update");
      return changeCachedList(queryClient, listId, (detail) =>
        counted({
          ...detail,
          items: detail.items.map((item) =>
            item.id === itemId ? withChanges(item, changes) : item,
          ),
        }),
      );
    },
    onSuccess: (saved, { listId, itemId }, before, { client: queryClient }) => {
      if (isLastChangeToItem(queryClient, listId, itemId)) {
        settleListChange(queryClient, listId, before, (detail) => withSavedItem(detail, saved));
      }
    },
  });
}

export const useUpdateItem = tastik.change(updateItemMutationOptions);

export function useChangeItem({ id, listId }: Pick<Item, "id" | "listId">) {
  const { mutate } = useUpdateItem();
  return (changes: UpdateItem) => mutate({ listId, itemId: id, changes });
}
