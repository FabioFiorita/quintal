import {
  focusManager,
  onlineManager,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { listChangesSending, listsKey, refreshListLater, refreshListNow } from "../lists/keys.ts";

interface OpenList {
  stop(): void;
  ended: boolean;
}

function openListId(queryKey: QueryKey) {
  const [product, lists, listId] = queryKey;
  if (queryKey.length !== 3 || product !== listsKey[0] || lists !== listsKey[1]) return undefined;
  return typeof listId === "string" ? listId : undefined;
}

export function watchOpenLists(queryClient: QueryClient, client: TastikClient) {
  const open = new Map<string, OpenList>();

  function refresh(listId: string) {
    if (listChangesSending(queryClient, listId) > 0) refreshListLater(queryClient, listId);
    else refreshListNow(queryClient, listId);
  }

  function watch(listId: string) {
    const list: OpenList = { stop: () => undefined, ended: false };
    open.set(listId, list);
    list.stop = client.watchList(listId, {
      changed: () => refresh(listId),
      ended: () => {
        list.ended = true;
      },
    });
  }

  function reconnect(ready: boolean) {
    if (!ready) return;
    for (const [listId, list] of open) {
      if (list.ended) watch(listId);
    }
  }

  focusManager.subscribe(reconnect);
  onlineManager.subscribe(reconnect);
  queryClient.getQueryCache().subscribe(({ type, query }) => {
    if (type !== "observerAdded" && type !== "observerRemoved" && type !== "removed") return;
    const listId = openListId(query.queryKey);
    if (!listId) return;
    const shown = type !== "removed" && query.getObserversCount() > 0;
    if (shown && !open.has(listId)) watch(listId);
    if (!shown && open.has(listId)) {
      open.get(listId)?.stop();
      open.delete(listId);
    }
  });
}
