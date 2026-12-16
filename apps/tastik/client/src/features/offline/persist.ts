import {
  keepOffline as keepProductOffline,
  type OfflineProduct,
  type OfflineStorage,
} from "@quintal/api/client";
import { offlineAccount } from "@quintal/auth/client";
import { subscriptionSchema } from "@quintal/subscriptions/contracts";
import {
  v4ActiveListsSchema,
  accountPreferencesSchema,
  createItemSchema,
  listDetailSchema,
  listsSchema,
  updateItemSchema,
} from "@tastik/contracts";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { z } from "zod";
import { TastikOfflineError } from "../../errors.ts";
import { accountScope } from "../account/scope.ts";
import { isEdit } from "../lists/items.ts";
import { addItemChange, updateItemChange } from "../lists/keys.ts";
import type { UpdateItemVariables } from "../lists/update-item.ts";

export type { OfflineStorage };

export const offlineStorageKey = "tastik-offline";

function keptQuery(queryKey: QueryKey): z.ZodType | undefined {
  const [app, name, id, ...rest] = queryKey;
  if (app !== "tastik" || rest.length > 0) return undefined;
  if (name === "lists") return id === undefined ? listsSchema : listDetailSchema;
  if (id !== undefined) return undefined;
  if (name === "v4-active-lists") return v4ActiveListsSchema.nullable();
  if (name === "preferences") return accountPreferencesSchema;
  if (name === "subscription") return subscriptionSchema;
  return undefined;
}

export const tastikOffline: OfflineProduct = {
  account: offlineAccount(accountScope),
  storageKey: offlineStorageKey,
  keptQuery,
  queuedChanges: [
    {
      mutationKey: addItemChange.mutationKey,
      variables: z.object({ listId: z.uuid(), item: createItemSchema }),
    },
    {
      mutationKey: updateItemChange.mutationKey,
      variables: z.object({ listId: z.uuid(), itemId: z.uuid(), changes: updateItemSchema }),
      queues: (variables) => !isEdit((variables as UpdateItemVariables).changes),
    },
  ],
  offlineError: () => new TastikOfflineError(),
};

export function keepOffline(
  queryClient: QueryClient,
  storage: OfflineStorage,
  options?: { throttleTime?: number },
) {
  return keepProductOffline(queryClient, storage, tastikOffline, options);
}
