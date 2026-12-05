import type { MutationKey, QueryClient, QueryKey } from "@tanstack/react-query";
import { isTransient } from "./errors.ts";

export const queuedRetries = 3;

export function retryTransient(failureCount: number, error: unknown) {
  return failureCount < queuedRetries && isTransient(error);
}

const accountChangesSeen = new WeakMap<QueryClient, number>();

function accountChanges(queryClient: QueryClient) {
  return accountChangesSeen.get(queryClient) ?? 0;
}

export function endCachedChanges(queryClient: QueryClient) {
  accountChangesSeen.set(queryClient, accountChanges(queryClient) + 1);
}

export interface CachedChange<Data> {
  readonly previous?: Data;
  readonly accountChanges: number;
}

export function startCachedChange(queryClient: QueryClient): CachedChange<never> {
  return { accountChanges: accountChanges(queryClient) };
}

export async function changeCachedQuery<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: (data: Data) => Data,
): Promise<CachedChange<Data>> {
  await queryClient.cancelQueries({ queryKey, exact: true });
  const started = startCachedChange(queryClient);
  const previous = queryClient.getQueryData<Data>(queryKey);
  if (previous !== undefined) queryClient.setQueryData(queryKey, change(previous));
  return { ...started, previous };
}

export function settleCachedQuery<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: CachedChange<Data> | undefined,
  data: Data,
) {
  if (change?.accountChanges === accountChanges(queryClient)) {
    queryClient.setQueryData(queryKey, data);
  }
}

export function restoreCachedQuery<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: CachedChange<Data> | undefined,
) {
  if (change?.previous !== undefined) {
    settleCachedQuery(queryClient, queryKey, change, change.previous);
  }
}

export function changesSending(
  queryClient: QueryClient,
  mutationKey: MutationKey,
  isFor?: (variables: unknown) => boolean,
) {
  return queryClient.isMutating({
    mutationKey,
    predicate: isFor ? (mutation) => isFor(mutation.state.variables) : undefined,
  });
}

export function refreshAfterLastChange(
  queryClient: QueryClient,
  mutationKey: MutationKey,
  refresh: () => Promise<unknown>,
) {
  if (changesSending(queryClient, mutationKey) > 1) return;
  return refresh();
}
