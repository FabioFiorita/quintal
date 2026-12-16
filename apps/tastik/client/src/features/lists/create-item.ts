import type { Session } from "@quintal/auth/contracts";
import type { CreateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { checkOfflineV4Change } from "../imports/active-lists.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey } from "../account/session.ts";
import { counted, newItem, withAddedItem } from "./items.ts";
import {
  addItemChange,
  changeCachedList,
  isLastChangeToItem,
  settleListChange,
  undoListChange,
} from "./keys.ts";

export interface CreateItemVariables {
  readonly listId: string;
  readonly item: CreateItem;
}

export function createItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...addItemChange,
    mutationFn: ({ listId, item }: CreateItemVariables) => client.createItem(listId, item),
    onMutate: ({ listId, item }, { client: queryClient }) => {
      checkOfflineV4Change(queryClient, client, listId, "add");
      const addedBy = queryClient.getQueryData<Session | null>(sessionKey)?.account.id ?? null;
      return changeCachedList(queryClient, listId, (detail) =>
        detail.items.some((entry) => entry.id === item.id)
          ? detail
          : counted({
              ...detail,
              items: [...detail.items, newItem(detail, item, new Date().toISOString(), addedBy)],
            }),
      );
    },
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (added, { listId }, before, { client: queryClient }) => {
      if (isLastChangeToItem(queryClient, listId, added.id)) {
        settleListChange(queryClient, listId, before, (detail) => withAddedItem(detail, added));
      }
    },
  });
}

export function useCreateItem() {
  return useMutation(createItemMutationOptions(useTastikClient()));
}
