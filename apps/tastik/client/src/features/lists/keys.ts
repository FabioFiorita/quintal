import type { ListDetail } from "@tastik/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { isTransient } from "../../errors.ts";

export const listsKey = ["tastik", "lists"] as const;

export const preferencesKey = ["tastik", "preferences"] as const;

export function listKey(listId: string) {
  return [...listsKey, listId] as const;
}

export async function changeCachedList(
  queryClient: QueryClient,
  listId: string,
  change: (detail: ListDetail) => ListDetail,
) {
  const key = listKey(listId);
  await queryClient.cancelQueries({ queryKey: key });
  const previous = queryClient.getQueryData<ListDetail>(key);
  if (previous) queryClient.setQueryData(key, change(previous));
  return { previous };
}

export function restoreCachedList(
  queryClient: QueryClient,
  listId: string,
  snapshot: { previous?: ListDetail } | undefined,
) {
  if (snapshot?.previous) queryClient.setQueryData(listKey(listId), snapshot.previous);
}

export function refreshLists(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: listsKey });
}

export const itemChange = {
  mutationKey: ["tastik", "item-change"],
  scope: { id: "tastik-item-change" },
} as const;

export const queuedRetries = 3;

function retryTransient(failureCount: number, error: unknown) {
  return failureCount < queuedRetries && isTransient(error);
}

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

export const listChange = {
  mutationKey: ["tastik", "list-change"],
} as const;

export function refreshAfterItemChange(queryClient: QueryClient) {
  if (queryClient.isMutating({ mutationKey: itemChange.mutationKey }) > 1) return;
  return refreshLists(queryClient);
}
