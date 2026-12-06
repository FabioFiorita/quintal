import { createOfflineQueryClient, type OfflineQueryClientOptions } from "@quintal/api/client";
import { sessionCheck } from "@quintal/auth/client";
import type { TastikClient } from "../../client.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
import { addItemChange, listsKey, reloadsUnlessChanging, updateItemChange } from "../lists/keys.ts";
import { accountScope } from "../account/scope.ts";
import { watchOpenLists } from "../live/open-lists.ts";
import { updateItemMutationOptions } from "../lists/update-item.ts";
import { tastikOffline } from "./persist.ts";

export type TastikQueryClientOptions = OfflineQueryClientOptions;

export function createTastikQueryClient(
  client: TastikClient,
  options: TastikQueryClientOptions = {},
) {
  const queryClient = createOfflineQueryClient(tastikOffline, {
    ...options,
    checkSession: sessionCheck(client, accountScope),
  });
  const reloads = reloadsUnlessChanging(queryClient);
  queryClient.setQueryDefaults(listsKey, {
    refetchOnMount: reloads,
    refetchOnWindowFocus: reloads,
    refetchOnReconnect: reloads,
  });
  queryClient.setMutationDefaults(addItemChange.mutationKey, createItemMutationOptions(client));
  queryClient.setMutationDefaults(updateItemChange.mutationKey, updateItemMutationOptions(client));
  watchOpenLists(queryClient, client);
  return queryClient;
}
