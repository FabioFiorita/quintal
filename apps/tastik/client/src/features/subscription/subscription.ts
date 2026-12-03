import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export const subscriptionKey = ["tastik", "subscription"] as const;

export function subscriptionQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: subscriptionKey,
    queryFn: ({ signal }) => client.subscription(signal),
  });
}

export function useSubscription() {
  return useQuery(subscriptionQueryOptions(useTastikClient()));
}

export function reopenAfterSubscribing(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    queryKey: ["tastik"],
    predicate: ({ queryKey }) => queryKey[1] !== "session" && queryKey[1] !== subscriptionKey[1],
  });
}
