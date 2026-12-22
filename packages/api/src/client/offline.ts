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
import { endsSession } from "./errors.ts";
import {
  checkSession,
  forgetStoredCopy,
  rememberSessionCheck,
  rememberStoredCopy,
} from "./stored-copy.ts";

const keptOfflineFor = 7 * 24 * 60 * 60 * 1000;

export interface OfflineStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface QueuedChange {
  readonly mutationKey: MutationKey;
  readonly variables: z.ZodType;
  readonly queues?: (variables: unknown) => boolean;
}

export interface OfflineAccount {
  readonly sessionKey: QueryKey;
  readonly sessionSchema: z.ZodType;
  endSession(queryClient: QueryClient): void;
}

export interface OfflineScope<Prefix extends string> {
  readonly prefix: Prefix;
  readonly onAccountChange: (queryClient: QueryClient) => void;
}

export interface OfflineProduct {
  readonly account: OfflineAccount;
  readonly storageKey: string;
  keptQuery(queryKey: QueryKey): z.ZodType | undefined;
  readonly queuedChanges: readonly QueuedChange[];
  offlineError(): Error;
}

export function offlineScope<Prefix extends string>(
  prefix: Prefix,
  changeKey: MutationKey,
): OfflineScope<Prefix> {
  return {
    prefix,
    onAccountChange: (queryClient) => {
      forgetStoredCopy(queryClient);
      const mutations = queryClient.getMutationCache();
      for (const mutation of mutations.findAll({ mutationKey: changeKey })) {
        mutations.remove(mutation);
      }
    },
  };
}

function queuedChange(product: OfflineProduct, mutationKey: MutationKey | undefined) {
  if (!mutationKey) return undefined;
  const key = hashKey(mutationKey);
  return product.queuedChanges.find((change) => hashKey(change.mutationKey) === key);
}

function queuesOffline(
  product: OfflineProduct,
  mutationKey: MutationKey | undefined,
  variables: unknown,
) {
  const change = queuedChange(product, mutationKey);
  return !!change && (change.queues?.(variables) ?? true);
}

function isQueuedChange(
  product: OfflineProduct,
  mutationKey: MutationKey | undefined,
  variables: unknown,
) {
  const change = queuedChange(product, mutationKey);
  return (
    !!change &&
    change.variables.safeParse(variables).success &&
    queuesOffline(product, mutationKey, variables)
  );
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

export type ChangeOptions = ReturnType<QueryClient["getMutationDefaults"]> & {
  readonly mutationKey?: MutationKey;
};

export interface OfflineQueryClientSetup extends OfflineQueryClientOptions {
  readonly checkSession: (queryClient: QueryClient) => Promise<unknown>;
  readonly changes: readonly ChangeOptions[];
}

function resumeQueuedChanges(
  queryClient: QueryClient,
  product: OfflineProduct,
  changes: readonly ChangeOptions[],
) {
  for (const { mutationKey } of product.queuedChanges) {
    const key = hashKey(mutationKey);
    const options = changes.find(
      (change) => change.mutationKey && hashKey(change.mutationKey) === key,
    );
    if (!options) {
      throw new Error(
        `Pass the options that send ${key}, or it stays on the phone after a restart.`,
      );
    }
    queryClient.setMutationDefaults(mutationKey, options);
  }
}

class QueuedMutationCache extends MutationCache {
  override runNext(...[mutation]: Parameters<MutationCache["runNext"]>) {
    return super.runNext(mutation).catch(() => undefined);
  }
}

export function createOfflineQueryClient(
  product: OfflineProduct,
  { onError, checkSession, changes }: OfflineQueryClientSetup,
) {
  function failed(error: unknown) {
    if (endsSession(error)) product.account.endSession(queryClient);
    onError?.(error);
  }
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: keptOfflineFor } },
    queryCache: new QueryCache({ onError: failed }),
    mutationCache: new QueuedMutationCache({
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
  resumeQueuedChanges(queryClient, product, changes);
  rememberSessionCheck(queryClient, () => checkSession(queryClient));
  return queryClient;
}

function keptQuerySchema(product: OfflineProduct, queryKey: QueryKey) {
  if (isSession(product, queryKey)) return product.account.sessionSchema;
  return product.keptQuery(queryKey);
}

function isSession(product: OfflineProduct, queryKey: QueryKey) {
  return hashKey(queryKey) === hashKey(product.account.sessionKey);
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

function restoredCache(product: OfflineProduct, text: string): PersistedClient {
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
  storage: OfflineStorage,
  options?: { throttleTime?: number },
) => Promise<() => void>;

export function keepOffline(product: OfflineProduct): KeepOffline {
  return (queryClient, storage, { throttleTime = 1000 } = {}) =>
    keepProductOffline(queryClient, storage, product, throttleTime);
}

async function keepProductOffline(
  queryClient: QueryClient,
  storage: OfflineStorage,
  product: OfflineProduct,
  throttleTime: number,
) {
  const persister = createAsyncStoragePersister({
    storage,
    key: product.storageKey,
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
  rememberStoredCopy(queryClient, () => void storage.removeItem(product.storageKey));
  await restoring;
  for (const mutation of queryClient.getMutationCache().getAll()) {
    if (mutation.state.isPaused) keptOnThePhone.add(mutation);
  }
  if (
    onlineManager.isOnline() &&
    queryClient.getQueryData(product.account.sessionKey) !== undefined
  ) {
    await checkSession(queryClient)?.catch(() => undefined);
  }
  void queryClient.resumePausedMutations();
  return stop;
}
