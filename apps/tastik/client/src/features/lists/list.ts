import { type QueryClient } from "@tanstack/react-query";
import { tastik, TastikApiError } from "../../product.ts";
import { listKey, openListId } from "./keys.ts";

export const [listQueryOptions, useList] = tastik.query(listKey, (client, signal, listId) =>
  client.getList(listId, signal),
);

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
