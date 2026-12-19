import { followChanges } from "@quintal/api/client";
import { matchQuery, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { sessionQueryOptions } from "../account/session.ts";
import { itemChange, listChange, listsKey, newListChange, smartAddChange } from "../lists/keys.ts";

const changes = [itemChange, listChange, newListChange, smartAddChange].map(({ mutationKey }) => ({
  mutationKey,
}));

export function onListsChange(
  client: TastikClient,
  queryClient: QueryClient,
  refresh: () => void,
): () => void {
  const sessionKey = sessionQueryOptions(client).queryKey;
  const stopChanges = followChanges(queryClient, { changes, sessionKey }, refresh);
  const stopLists = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || event.action.manual) return;
    if (matchQuery({ queryKey: listsKey, exact: true }, event.query)) refresh();
  });
  return () => {
    stopChanges();
    stopLists();
  };
}
