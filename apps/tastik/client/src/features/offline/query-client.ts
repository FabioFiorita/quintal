import {
  hashKey,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
  type MutationKey,
} from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { TastikOfflineError } from "../../errors.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
import { isEdit } from "../lists/items.ts";
import { addItemChange, updateItemChange } from "../lists/keys.ts";
import { updateItemMutationOptions, type UpdateItemVariables } from "../lists/update-item.ts";

export const keptOfflineFor = 7 * 24 * 60 * 60 * 1000;

export function queuesOffline(mutationKey: MutationKey | undefined, variables: unknown) {
  if (!mutationKey) return false;
  const key = hashKey(mutationKey);
  if (key === hashKey(addItemChange.mutationKey)) return true;
  if (key !== hashKey(updateItemChange.mutationKey)) return false;
  return !isEdit((variables as UpdateItemVariables).changes);
}

export interface TastikQueryClientOptions {
  readonly onError?: (error: unknown) => void;
}

export function createTastikQueryClient(
  client: TastikClient,
  { onError }: TastikQueryClientOptions = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: keptOfflineFor } },
    queryCache: new QueryCache({ onError: (error) => onError?.(error) }),
    mutationCache: new MutationCache({
      onMutate: (variables, mutation) => {
        if (onlineManager.isOnline() || queuesOffline(mutation.options.mutationKey, variables)) {
          return;
        }
        throw new TastikOfflineError();
      },
      onError: (error) => onError?.(error),
    }),
  });
  queryClient.setMutationDefaults(addItemChange.mutationKey, createItemMutationOptions(client));
  queryClient.setMutationDefaults(updateItemChange.mutationKey, updateItemMutationOptions(client));
  return queryClient;
}
