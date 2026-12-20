import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { TastikApiError } from "../../errors.ts";
import { useTastikClient } from "../../provider.ts";
import { listKey, openListId } from "./keys.ts";

export function listQueryOptions(client: TastikClient, listId: string) {
  return queryOptions({
    queryKey: listKey(listId),
    queryFn: ({ signal }) => client.getList(listId, signal),
  });
}

export function useList(listId: string) {
  return useQuery(listQueryOptions(useTastikClient(), listId));
}

export function isListGone(error: unknown) {
  return error instanceof TastikApiError && error.body.error === "list_not_found";
}

export function onListGone(queryClient: QueryClient, gone: (listId: string) => void) {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    const listId = openListId(event.query.queryKey);
    if (listId !== undefined && isListGone(event.action.error)) gone(listId);
  });
}
