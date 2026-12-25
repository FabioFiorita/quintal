import type { OfflineQueryClientOptions } from "@quintal/api/client";
import { createItemSchema, updateItemSchema } from "@tastik/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
import { isEdit } from "../lists/items.ts";
import { addItemChange, listsKey, reloadsUnlessChanging, updateItemChange } from "../lists/keys.ts";
import { updateItemMutationOptions, type UpdateItemVariables } from "../lists/update-item.ts";
import { watchOpenLists } from "../live/open-lists.ts";

const { createQueryClient, keepOffline } = tastik.offline([
  {
    change: addItemChange,
    variables: z.object({ listId: z.uuid(), item: createItemSchema }),
    options: createItemMutationOptions,
  },
  {
    change: updateItemChange,
    variables: z.object({ listId: z.uuid(), itemId: z.uuid(), changes: updateItemSchema }),
    queues: (variables) => !isEdit((variables as UpdateItemVariables).changes),
    options: updateItemMutationOptions,
  },
]);

export { keepOffline };

export function createTastikQueryClient(client: TastikClient, options?: OfflineQueryClientOptions) {
  const queryClient = createQueryClient(client, options);
  const reloads = reloadsUnlessChanging(queryClient);
  queryClient.setQueryDefaults(listsKey, {
    refetchOnMount: reloads,
    refetchOnWindowFocus: reloads,
    refetchOnReconnect: reloads,
  });
  watchOpenLists(queryClient, client);
  return queryClient;
}

export function onMutationFailure(queryClient: QueryClient, failed: (error: unknown) => void) {
  return queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error") failed(event.action.error);
  });
}
