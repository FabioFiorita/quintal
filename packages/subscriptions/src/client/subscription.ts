import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Subscription } from "../contracts/schemas.ts";

export type ReadSubscription = (signal?: AbortSignal) => Promise<Subscription>;

export function subscriptionKey(prefix: string) {
  return [prefix, "subscription"] as const;
}

export function subscriptionQueryOptions(read: ReadSubscription, prefix: string) {
  return queryOptions({
    queryKey: subscriptionKey(prefix),
    queryFn: ({ signal }) => read(signal),
  });
}

export function reopenAfterSubscribing(queryClient: QueryClient, prefix: string) {
  const [, subscription] = subscriptionKey(prefix);
  return queryClient.invalidateQueries({
    queryKey: [prefix],
    predicate: ({ queryKey }) => queryKey[1] !== "session" && queryKey[1] !== subscription,
  });
}
