import {
  type CachedChange,
  changeCachedQuery,
  refreshAfterLastChange,
  restoreCachedQuery,
  retryTransient,
} from "@quintal/api/client";
import type { ListDetail } from "@tastik/contracts";
import type { QueryClient } from "@tanstack/react-query";

export const listsKey = ["tastik", "lists"] as const;

export const preferencesKey = ["tastik", "preferences"] as const;

export function listKey(listId: string) {
  return [...listsKey, listId] as const;
}

export function changeCachedList(
  queryClient: QueryClient,
  listId: string,
  change: (detail: ListDetail) => ListDetail,
) {
  return changeCachedQuery(queryClient, listKey(listId), change);
}

export function restoreCachedList(
  queryClient: QueryClient,
  listId: string,
  change: CachedChange<ListDetail> | undefined,
) {
  restoreCachedQuery(queryClient, listKey(listId), change);
}

export function refreshLists(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: listsKey });
}

export const itemChange = {
  mutationKey: ["tastik", "item-change"],
  scope: { id: "tastik-item-change" },
} as const;

export const addItemChange = {
  mutationKey: [...itemChange.mutationKey, "add"],
  scope: itemChange.scope,
  retry: retryTransient,
} as const;

export const updateItemChange = {
  mutationKey: [...itemChange.mutationKey, "update"],
  scope: itemChange.scope,
  retry: retryTransient,
} as const;

export const moveItemChange = {
  mutationKey: [...itemChange.mutationKey, "move"],
  scope: itemChange.scope,
} as const;

export const smartAddChange = {
  mutationKey: ["tastik", "smart-add"],
} as const;

export const listChange = {
  mutationKey: ["tastik", "list-change"],
} as const;

export const newListChange = {
  mutationKey: ["tastik", "new-list"],
} as const;

export function refreshAfterItemChange(queryClient: QueryClient) {
  return refreshAfterLastChange(queryClient, itemChange.mutationKey, () =>
    refreshLists(queryClient),
  );
}
