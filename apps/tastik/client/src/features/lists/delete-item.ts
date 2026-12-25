import type { CreateItem } from "@tastik/contracts";
import { mutationOptions, useMutation, useMutationState } from "@tanstack/react-query";
import { useState } from "react";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { useCreateItem } from "./create-item.ts";
import { counted } from "./items.ts";
import { changeCachedList, itemChange, undoListChange, type CachedListChange } from "./keys.ts";

export interface DeleteItemVariables {
  readonly listId: string;
  readonly itemId: string;
}

const deleteItemChange = {
  ...itemChange,
  mutationKey: [...itemChange.mutationKey, "delete"],
} as const;

function itemToRestore(
  { itemId }: DeleteItemVariables,
  before: CachedListChange | undefined,
): CreateItem | undefined {
  const items = before?.detail.previous?.items ?? [];
  const index = items.findIndex(({ id }) => id === itemId);
  const deleted = items[index];
  if (!deleted) return undefined;
  const {
    listId: _listId,
    addedBy: _addedBy,
    version: _version,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...item
  } = deleted;
  return { ...item, before: items[index + 1]?.id ?? null };
}

export function deleteItemMutationOptions(
  client: TastikClient,
  onDeleted?: (item: CreateItem) => void,
) {
  return mutationOptions({
    ...deleteItemChange,
    mutationFn: ({ listId, itemId }: DeleteItemVariables) => client.deleteItem(listId, itemId),
    onMutate: ({ listId, itemId }, { client: queryClient }) =>
      changeCachedList(queryClient, listId, (detail) =>
        counted({ ...detail, items: detail.items.filter((item) => item.id !== itemId) }),
      ),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      undoListChange(queryClient, listId, before),
    onSuccess: (_deleted, variables, before) => {
      const item = itemToRestore(variables, before);
      if (item) onDeleted?.(item);
    },
  });
}

export function useDeleteItem(onDeleted?: (item: CreateItem) => void) {
  return useMutation(deleteItemMutationOptions(useTastikClient(), onDeleted));
}

export function useLastDeletedItem(listId: string, offeredFor: number) {
  const [since, setSince] = useState(() => Date.now() - offeredFor);
  const { mutate } = useCreateItem();
  const last = useMutationState({
    filters: { mutationKey: deleteItemChange.mutationKey, status: "success" },
    select: ({ state }) => {
      const variables = state.variables as DeleteItemVariables;
      return {
        listId: variables.listId,
        at: state.submittedAt,
        item: itemToRestore(variables, state.context as CachedListChange | undefined),
      };
    },
  }).findLast((deleted) => deleted.listId === listId && deleted.at >= since);
  const dismiss = () => (last ? setSince(last.at + 1) : undefined);
  if (!last?.item) return undefined;
  const { at, item } = last;
  return {
    until: at + offeredFor,
    dismiss,
    undo: () => {
      dismiss();
      mutate({ listId, item });
    },
  };
}
