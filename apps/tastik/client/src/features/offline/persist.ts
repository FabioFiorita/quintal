import { sessionSchema } from "@quintal/auth/contracts";
import {
  accountPreferencesSchema,
  createItemSchema,
  listDetailSchema,
  listsSchema,
  subscriptionSchema,
  updateItemSchema,
} from "@tastik/contracts";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { persistQueryClient, type PersistedClient } from "@tanstack/query-persist-client-core";
import { hashKey, type MutationKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { z } from "zod";
import { addItemChange, updateItemChange } from "../lists/keys.ts";
import { keptOfflineFor, queuesOffline } from "./query-client.ts";

export interface OfflineStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export const offlineStorageKey = "tastik-offline";

function keptQuerySchema(queryKey: QueryKey): z.ZodType | undefined {
  const [app, name, id, ...rest] = queryKey;
  if (app !== "tastik" || rest.length > 0) return undefined;
  if (name === "lists") return id === undefined ? listsSchema : listDetailSchema;
  if (id !== undefined) return undefined;
  if (name === "session") return sessionSchema.nullable();
  if (name === "preferences") return accountPreferencesSchema;
  if (name === "subscription") return subscriptionSchema;
  return undefined;
}

const queuedChangeSchemas = new Map<string, z.ZodType>([
  [hashKey(addItemChange.mutationKey), z.object({ listId: z.uuid(), item: createItemSchema })],
  [
    hashKey(updateItemChange.mutationKey),
    z.object({ listId: z.uuid(), itemId: z.uuid(), changes: updateItemSchema }),
  ],
]);

function isQueuedChange(mutationKey: MutationKey | undefined, variables: unknown) {
  const schema = mutationKey && queuedChangeSchemas.get(hashKey(mutationKey));
  return !!schema && schema.safeParse(variables).success && queuesOffline(mutationKey, variables);
}

function stored(client: PersistedClient) {
  const { queries, mutations } = client.clientState;
  return JSON.stringify({
    ...client,
    clientState: {
      queries,
      mutations: mutations.map((mutation) => ({
        ...mutation,
        state: { ...mutation.state, context: undefined },
      })),
    },
  });
}

export function restoredCache(text: string): PersistedClient {
  const client = JSON.parse(text) as PersistedClient;
  const { queries, mutations } = client.clientState;
  return {
    ...client,
    clientState: {
      queries: queries.filter(
        (query) => keptQuerySchema(query.queryKey)?.safeParse(query.state.data).success === true,
      ),
      mutations: mutations
        .filter(
          (mutation) =>
            mutation.state.status === "pending" &&
            isQueuedChange(mutation.mutationKey, mutation.state.variables),
        )
        .map((mutation) => ({ ...mutation, state: { ...mutation.state, isPaused: true } })),
    },
  };
}

export async function keepOffline(
  queryClient: QueryClient,
  storage: OfflineStorage,
  { throttleTime = 1000 }: { throttleTime?: number } = {},
) {
  const persister = createAsyncStoragePersister({
    storage,
    key: offlineStorageKey,
    throttleTime,
    serialize: stored,
    deserialize: restoredCache,
  });
  const [stop, restoring] = persistQueryClient({
    queryClient,
    persister,
    maxAge: keptOfflineFor,
    dehydrateOptions: {
      shouldDehydrateQuery: (query) =>
        query.state.status === "success" && keptQuerySchema(query.queryKey) !== undefined,
      shouldDehydrateMutation: (mutation) =>
        mutation.state.status === "pending" &&
        isQueuedChange(mutation.options.mutationKey, mutation.state.variables),
    },
  });
  await restoring;
  void queryClient.resumePausedMutations();
  return stop;
}
