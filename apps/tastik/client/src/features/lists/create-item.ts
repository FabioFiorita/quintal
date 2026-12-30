import { changeOptions, useChange } from "@quintal/api/client";
import type { Session } from "@quintal/auth/contracts";
import { newItem, newItemKind, type CreateItem, type Item } from "@tastik/contracts";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik, useTastikClient } from "../../product.ts";
import { checkOfflineV4Change } from "../imports/active-lists.ts";
import { showsQuickAddRetry } from "./change-failure.ts";
import { counted, placedBefore, withAddedItem } from "./items.ts";
import {
  addItemChange,
  changeCachedList,
  changedListId,
  isLastChangeToItem,
  settleListChange,
  refreshListLater,
} from "./keys.ts";

export interface CreateItemVariables {
  readonly listId: string;
  readonly item: CreateItem;
}

type AdditionReceipt = (inserted: Item | undefined, submitted: CreateItem) => void;

export function createItemMutationOptions(client: TastikClient, onReceipt?: AdditionReceipt) {
  return changeOptions({
    ...addItemChange,
    mutationFn: async ({ listId, item }: CreateItemVariables) => {
      let inserted = false;
      const result = await client.createItem(listId, item, () => {
        inserted = true;
      });
      onReceipt?.(inserted ? result : undefined, item);
      return result;
    },
    onMutate: ({ listId, item }, { client: queryClient }) => {
      const { id, kind, name, before = null, ...fields } = item;
      checkOfflineV4Change(queryClient, client, listId, "add");
      const addedBy =
        queryClient.getQueryData<Session | null>(tastik.sessionKey)?.account.id ?? null;
      const createdAt = new Date().toISOString();
      return changeCachedList(queryClient, listId, (detail) => {
        if (detail.items.some((entry) => entry.id === id)) return detail;
        const added = newItem(
          { id, listId, kind: kind ?? newItemKind(detail.kind), name, addedBy, createdAt },
          fields,
        );
        return counted({ ...detail, items: placedBefore(detail.items, added, before) });
      });
    },
    onError: (_error, { listId, item }, before, { client: queryClient }) => {
      if (
        before?.detail.previous &&
        !before.detail.previous.items.some((entry) => entry.id === item.id)
      ) {
        settleListChange(queryClient, listId, before, (detail) =>
          counted({
            ...detail,
            items: detail.items.filter((entry) => entry.id !== item.id),
          }),
        );
      }
      refreshListLater(queryClient, listId);
    },
    onSuccess: (added, { listId }, before, { client: queryClient }) => {
      if (isLastChangeToItem(queryClient, listId, added.id)) {
        settleListChange(queryClient, listId, before, (detail) => withAddedItem(detail, added));
      }
    },
  });
}

export const useCreateItem = tastik.change(createItemMutationOptions);

export function useQuickAdd(listId: string, onAdded?: AdditionReceipt) {
  const cache = useQueryClient().getMutationCache();
  const { mutate } = useChange({
    ...createItemMutationOptions(useTastikClient(), onAdded),
    meta: { quickAdd: true },
  });
  const [failed] = useMutationState({
    filters: {
      mutationKey: addItemChange.mutationKey,
      status: "error",
      predicate: (mutation) =>
        showsQuickAddRetry(mutation) && changedListId(mutation.state.variables) === listId,
    },
    select: ({ mutationId, state }) => ({
      mutationId,
      error: state.error,
      variables: state.variables as CreateItemVariables,
    }),
  });
  function dismiss() {
    const failure = cache.getAll().find((entry) => entry.mutationId === failed?.mutationId);
    if (failure) cache.remove(failure);
  }
  function retry() {
    if (!failed) return;
    dismiss();
    mutate(failed.variables);
  }
  return { mutate, failed, dismiss, retry };
}
