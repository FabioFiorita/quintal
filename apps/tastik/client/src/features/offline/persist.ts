import { sessionSchema } from "@quintal/auth/contracts";
import { subscriptionSchema } from "@quintal/subscriptions/contracts";
import {
  accountPreferencesSchema,
  createItemSchema,
  listDetailSchema,
  listsSchema,
  updateItemSchema,
} from "@tastik/contracts";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { persistQueryClient, type PersistedClient } from "@tanstack/query-persist-client-core";
import {
  hashKey,
  onlineManager,
  type MutationKey,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { z } from "zod";
import { sessionKey } from "../account/session.ts";
import { addItemChange, updateItemChange } from "../lists/keys.ts";
import { keptOfflineFor, queuesOffline } from "./query-client.ts";
import { checkSession, rememberStoredCopy } from "./stored-copy.ts";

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
      queries: queries.map((query) => ({
        ...query,
        state: { ...query.state, status: "success", error: null, fetchFailureReason: null },
      })),
      mutations: mutations.map((mutation) => ({
        ...mutation,
        state: { ...mutation.state, context: undefined },
      })),
    },
  });
}

function isSession(queryKey: QueryKey) {
  return hashKey(queryKey) === hashKey(sessionKey);
}

export function restoredCache(text: string): PersistedClient {
  const client = JSON.parse(text) as PersistedClient;
  const queries = client.clientState.queries.filter(
    (query) => keptQuerySchema(query.queryKey)?.safeParse(query.state.data).success === true,
  );
  const signedIn = queries.some((query) => isSession(query.queryKey) && query.state.data !== null);
  const mutations = signedIn ? client.clientState.mutations : [];
  return {
    ...client,
    clientState: {
      queries: signedIn ? queries : queries.filter((query) => isSession(query.queryKey)),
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
        query.state.data !== undefined && keptQuerySchema(query.queryKey) !== undefined,
      shouldDehydrateMutation: (mutation) =>
        mutation.state.status === "pending" &&
        isQueuedChange(mutation.options.mutationKey, mutation.state.variables),
    },
  });
  rememberStoredCopy(queryClient, () => void storage.removeItem(offlineStorageKey));
  await restoring;
  if (onlineManager.isOnline() && queryClient.getQueryData(sessionKey)) {
    await checkSession(queryClient)?.catch(() => undefined);
  }
  void queryClient.resumePausedMutations();
  return stop;
}
