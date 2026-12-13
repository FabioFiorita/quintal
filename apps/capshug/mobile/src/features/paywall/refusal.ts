import {
  createCapshugQueryClient,
  subscriptionQueryOptions,
  type CapshugClient,
} from "@capshug/client";
import { router } from "expo-router";
import { requiresSubscription } from "./requires-subscription.ts";

export { requiresSubscription };

export function openPaywall() {
  router.navigate("/subscribe");
}

export function createAppQueryClient(client: CapshugClient) {
  const queryClient = createCapshugQueryClient(client, {
    onError: (error) => {
      if (!requiresSubscription(error)) return;
      void queryClient
        .invalidateQueries({ queryKey: subscriptionQueryOptions(client).queryKey })
        .then(openPaywall);
    },
  });
  return queryClient;
}
