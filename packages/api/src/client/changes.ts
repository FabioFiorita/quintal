import type { MutationKey, QueryClient, QueryKey } from "@tanstack/react-query";
import { isTransient } from "./errors.ts";

export const queuedRetries = 3;

export function retryTransient(failureCount: number, error: unknown) {
  return failureCount < queuedRetries && isTransient(error);
}

export async function changeCachedQuery<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: (data: Data) => Data,
) {
  await queryClient.cancelQueries({ queryKey });
  const previous = queryClient.getQueryData<Data>(queryKey);
  if (previous !== undefined) queryClient.setQueryData(queryKey, change(previous));
  return { previous };
}

export function restoreCachedQuery<Data>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  snapshot: { previous?: Data } | undefined,
) {
  if (snapshot?.previous !== undefined) queryClient.setQueryData(queryKey, snapshot.previous);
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
