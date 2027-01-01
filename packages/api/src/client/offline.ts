import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { persistQueryClient, type PersistedClient } from "@tanstack/query-persist-client-core";
import {
  hashKey,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
  type MutationKey,
  type QueryKey,
} from "@tanstack/react-query";
import type { z } from "zod";
import { endCachedChanges } from "./changes.ts";
import { endsSession, isTransient } from "./errors.ts";
import type { DeviceStorage } from "./kept-on-device.ts";
import {
  checkSession,
  forgetStoredCopy,
  rememberSessionCheck,
  rememberStoredCopy,
} from "./stored-copy.ts";
import { wait } from "./wait.ts";

const keptOfflineFor = 7 * 24 * 60 * 60 * 1000;
const quietRetries = 2;
const longestSessionCheck = 2000;

export interface KeptQueries {
  readonly all?: z.ZodType;
  readonly each?: z.ZodType;
}

export type OfflineQueries = Readonly<Record<string, KeptQueries | null>>;

export type ChangeOptions = ReturnType<QueryClient["getMutationDefaults"]>;

export interface QueuedChange<Client> {
  readonly change: {
    readonly mutationKey: MutationKey;
    readonly scope: { readonly id: string };
  };
  readonly variables: z.ZodType;
  readonly queues?: (variables: unknown) => boolean;
  readonly options: (client: Client) => ChangeOptions;
}

export interface OfflineProduct<Client> {
  readonly prefix: string;
  readonly queries: OfflineQueries;
  readonly queuedChanges: readonly QueuedChange<Client>[];
  readonly sessionKey: QueryKey;
  endSession(queryClient: QueryClient): void;
  checkSession(queryClient: QueryClient, client: Client): Promise<unknown>;
  offlineError(): Error;
}

export function offlineStorageKey(prefix: string) {
  return `${prefix}-offline`;
}

const queuedScopes = new WeakMap<QueryClient, ReadonlySet<string | undefined>>();

export function forgetAccountChanges(queryClient: QueryClient) {
  endCachedChanges(queryClient);
  forgetStoredCopy(queryClient);
  const mutations = queryClient.getMutationCache();
  for (const mutation of mutations.getAll()) {
    if (queuedScopes.get(queryClient)?.has(mutation.options.scope?.id)) mutations.remove(mutation);
  }
}

function queuesOffline<Client>(
  product: OfflineProduct<Client>,
  mutationKey: MutationKey | undefined,
  variables: unknown,
) {
  if (!mutationKey) return undefined;
  const key = hashKey(mutationKey);
  const queued = product.queuedChanges.find(({ change }) => hashKey(change.mutationKey) === key);
  return queued && (queued.queues?.(variables) ?? true) ? queued : undefined;
}

function isQueuedChange<Client>(
  product: OfflineProduct<Client>,
  mutationKey: MutationKey | undefined,
  variables: unknown,
) {
  const queued = queuesOffline(product, mutationKey, variables);
  return queued?.variables.safeParse(variables).success === true;
}

interface ChangeState {
  readonly state: { readonly status: string; readonly isPaused: boolean };
}

const keptOnThePhone = new WeakSet<ChangeState>();

export function waitsOnThePhone(mutation: ChangeState) {
  return (
    mutation.state.status === "pending" &&
    (keptOnThePhone.has(mutation) || (mutation.state.isPaused && !onlineManager.isOnline()))
  );
}

export interface OfflineQueryClientOptions {
  readonly onError?: (error: unknown) => void;
}

function createOfflineQueryClient<Client>(
  product: OfflineProduct<Client>,
  client: Client,
  { onError }: OfflineQueryClientOptions,
) {
  function failed(error: unknown) {
    if (endsSession(error)) product.endSession(queryClient);
    onError?.(error);
  }
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) => failures < quietRetries && isTransient(error),
        gcTime: keptOfflineFor,
      },
    },
    queryCache: new QueryCache({ onError: failed }),
    mutationCache: new MutationCache({
      onMutate: (variables, mutation) => {
        if (onlineManager.isOnline()) return;
        if (!queuesOffline(product, mutation.options.mutationKey, variables)) {
          throw product.offlineError();
        }
        keptOnThePhone.add(mutation);
      },
      onError: failed,
    }),
  });
  for (const { change, options } of product.queuedChanges) {
    queryClient.setMutationDefaults(change.mutationKey, options(client));
  }
  queuedScopes.set(
    queryClient,
    new Set(product.queuedChanges.map(({ change }) => change.scope.id)),
  );
  rememberSessionCheck(queryClient, () => product.checkSession(queryClient, client));
  return queryClient;
}

function keptQuerySchema<Client>(
  { prefix, queries }: OfflineProduct<Client>,
  [product, name, id, ...rest]: QueryKey,
) {
  if (product !== prefix || typeof name !== "string" || rest.length > 0) return undefined;
  return id === undefined ? queries[name]?.all : queries[name]?.each;
}

function isSession<Client>(product: OfflineProduct<Client>, queryKey: QueryKey) {
  return hashKey(queryKey) === hashKey(product.sessionKey);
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

function restoredCache<Client>(product: OfflineProduct<Client>, text: string): PersistedClient {
  const client = JSON.parse(text) as PersistedClient;
  const queries = client.clientState.queries.filter(
    (query) =>
      keptQuerySchema(product, query.queryKey)?.safeParse(query.state.data).success === true,
  );
  const signedIn = queries.some(
    (query) => isSession(product, query.queryKey) && query.state.data !== null,
  );
  const mutations = signedIn ? client.clientState.mutations : [];
  return {
    ...client,
    clientState: {
      queries: signedIn ? queries : queries.filter((query) => isSession(product, query.queryKey)),
      mutations: mutations
        .filter(
          (mutation) =>
            mutation.state.status === "pending" &&
            isQueuedChange(product, mutation.mutationKey, mutation.state.variables),
        )
        .map((mutation) => ({ ...mutation, state: { ...mutation.state, isPaused: true } })),
    },
  };
}

export type KeepOffline = (
  queryClient: QueryClient,
  storage: DeviceStorage,
  options?: { throttleTime?: number },
) => Promise<() => void>;

export function offlineClient<Client>(product: OfflineProduct<Client>) {
  const keepOffline: KeepOffline = (queryClient, storage, { throttleTime = 1000 } = {}) =>
    keepProductOffline(queryClient, storage, product, throttleTime);
  return {
    keepOffline,
    createQueryClient: (client: Client, options: OfflineQueryClientOptions = {}) =>
      createOfflineQueryClient(product, client, options),
  };
}

async function keepProductOffline<Client>(
  queryClient: QueryClient,
  storage: DeviceStorage,
  product: OfflineProduct<Client>,
  throttleTime: number,
) {
  const storageKey = offlineStorageKey(product.prefix);
  const persister = createAsyncStoragePersister({
    storage,
    key: storageKey,
    throttleTime,
    serialize: stored,
    deserialize: (text) => restoredCache(product, text),
  });
  const [stop, restoring] = persistQueryClient({
    queryClient,
    persister,
    maxAge: keptOfflineFor,
    dehydrateOptions: {
      shouldDehydrateQuery: (query) =>
        query.state.data !== undefined && keptQuerySchema(product, query.queryKey) !== undefined,
      shouldDehydrateMutation: (mutation) =>
        mutation.state.status === "pending" &&
        isQueuedChange(product, mutation.options.mutationKey, mutation.state.variables),
    },
  });
  rememberStoredCopy(queryClient, () => void storage.removeItem(storageKey));
  await restoring;
  for (const mutation of queryClient.getMutationCache().getAll()) {
    if (mutation.state.isPaused) keptOnThePhone.add(mutation);
  }
  const session = queryClient.getQueryData(product.sessionKey);
  const checked =
    onlineManager.isOnline() && session !== undefined
      ? checkSession(queryClient)?.catch(() => undefined)
      : undefined;
  void Promise.resolve(checked).then(() => queryClient.resumePausedMutations());
  await (session === null ? checked : Promise.race([checked, wait(longestSessionCheck)]));
  return stop;
}
