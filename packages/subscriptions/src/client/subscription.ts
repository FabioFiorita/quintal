import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export type ReadSubscription = (signal?: AbortSignal) => Promise<Subscription>;
export type ReadSubscriptionManagement = (signal?: AbortSignal) => Promise<SubscriptionManagement>;

export function subscriptionKey(prefix: string) {
  return [prefix, "subscription"] as const;
}

export function subscriptionQueryOptions(read: ReadSubscription, prefix: string) {
  return queryOptions({
    queryKey: subscriptionKey(prefix),
    queryFn: ({ signal }) => read(signal),
  });
}

const portalLinkLifetimeMs = 5 * 60_000;

export function subscriptionManagementQueryOptions(
  read: ReadSubscriptionManagement,
  prefix: string,
) {
  return queryOptions({
    queryKey: [...subscriptionKey(prefix), "management"] as const,
    queryFn: ({ signal }) => read(signal),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: portalLinkLifetimeMs - 60_000,
  });
}

export function reopenAfterSubscribing(queryClient: QueryClient, prefix: string) {
  const [, subscription] = subscriptionKey(prefix);
  return queryClient.invalidateQueries({
    queryKey: [prefix],
    predicate: ({ queryKey }) => queryKey[1] !== "session" && queryKey[1] !== subscription,
  });
}
