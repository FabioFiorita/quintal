import type { Session } from "@quintal/auth/contracts";
import type { CreateItem, Item } from "@tastik/contracts";
import {
  mutationOptions,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { checkOfflineV4Change } from "../imports/active-lists.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey } from "../account/session.ts";
import { showsQuickAddRetry } from "./change-failure.ts";
import { counted, newItem, placedBefore, withAddedItem } from "./items.ts";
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
  return mutationOptions({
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
      checkOfflineV4Change(queryClient, client, listId, "add");
      const addedBy = queryClient.getQueryData<Session | null>(sessionKey)?.account.id ?? null;
      return changeCachedList(queryClient, listId, (detail) =>
        detail.items.some((entry) => entry.id === item.id)
          ? detail
          : counted({
              ...detail,
              items: placedBefore(
                detail.items,
                newItem(detail, item, new Date().toISOString(), addedBy),
                item.before ?? null,
              ),
            }),
      );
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

export function useCreateItem(onReceipt?: AdditionReceipt) {
  return useMutation(createItemMutationOptions(useTastikClient(), onReceipt));
}

export function useQuickAdd(listId: string, onAdded?: AdditionReceipt) {
  const cache = useQueryClient().getMutationCache();
  const { mutate } = useMutation({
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
