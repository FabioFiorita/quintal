import type { UpdateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { checkOfflineV4Change } from "../imports/active-lists.ts";
import { useTastikClient } from "../../provider.ts";
import { counted, withChanges, withSavedItem } from "./items.ts";
import {
  changeCachedList,
  isLastChangeToItem,
  settleListChange,
  undoListChange,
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
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (saved, { listId, itemId }, before, { client: queryClient }) => {
      if (isLastChangeToItem(queryClient, listId, itemId)) {
        settleListChange(queryClient, listId, before, (detail) => withSavedItem(detail, saved));
      }
    },
  });
}

export function useUpdateItem() {
  return useMutation(updateItemMutationOptions(useTastikClient()));
}
