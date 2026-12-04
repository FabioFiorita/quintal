import {
  hashKey,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
  type MutationKey,
} from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { endsSession, TastikOfflineError } from "../../errors.ts";
import { endSession } from "@quintal/auth/client";
import { accountScope } from "../account/scope.ts";
import { sessionQueryOptions } from "../account/session.ts";
import { createItemMutationOptions } from "../lists/create-item.ts";
import { isEdit } from "../lists/items.ts";
import { addItemChange, updateItemChange } from "../lists/keys.ts";
import { rememberSessionCheck } from "./stored-copy.ts";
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
  function failed(error: unknown) {
    if (endsSession(error)) endSession(queryClient, accountScope);
    onError?.(error);
  }
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: keptOfflineFor } },
    queryCache: new QueryCache({ onError: failed }),
    mutationCache: new MutationCache({
      onMutate: (variables, mutation) => {
        if (onlineManager.isOnline() || queuesOffline(mutation.options.mutationKey, variables)) {
          return;
        }
        throw new TastikOfflineError();
      },
      onError: failed,
    }),
  });
  rememberSessionCheck(queryClient, () =>
    queryClient.fetchQuery({ ...sessionQueryOptions(client), staleTime: 0 }),
  );
  queryClient.setMutationDefaults(addItemChange.mutationKey, createItemMutationOptions(client));
  queryClient.setMutationDefaults(updateItemChange.mutationKey, updateItemMutationOptions(client));
  return queryClient;
}
