import type { Session } from "@quintal/auth/contracts";
import type { DuplicateItem } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey } from "../account/session.ts";
import { duplicatedItem, withAddedItem } from "./items.ts";
import {
  changeCachedList,
  isLastChangeToItem,
  itemChange,
  settleListChange,
  undoListChange,
} from "./keys.ts";

export interface DuplicateItemVariables {
  readonly listId: string;
  readonly itemId: string;
  readonly copy: DuplicateItem;
}

export function duplicateItemMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...itemChange,
    mutationFn: ({ listId, itemId, copy }: DuplicateItemVariables) =>
      client.duplicateItem(listId, itemId, copy),
    onMutate: ({ listId, itemId, copy }, { client: queryClient }) => {
      const addedBy = queryClient.getQueryData<Session | null>(sessionKey)?.account.id ?? null;
      return changeCachedList(queryClient, listId, (detail) => {
        const source = detail.items.find((item) => item.id === itemId);
        if (!source) return detail;
        const added = duplicatedItem(source, copy.id, new Date().toISOString(), addedBy);
        return { ...withAddedItem(detail, added, itemId), updatedAt: detail.updatedAt };
      });
    },
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (added, { listId, itemId }, before, { client: queryClient }) => {
      if (isLastChangeToItem(queryClient, listId, added.id)) {
        settleListChange(queryClient, listId, before, (detail) =>
          withAddedItem(detail, added, itemId),
        );
      }
    },
  });
}

export function useDuplicateItem() {
  return useMutation(duplicateItemMutationOptions(useTastikClient()));
}
