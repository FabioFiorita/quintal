import {
  CapshugApiError,
  createCapshugQueryClient,
  subscriptionQueryOptions,
  type CapshugClient,
} from "@capshug/client";
import { router } from "expo-router";

export function requiresSubscription(error: unknown) {
  return error instanceof CapshugApiError && error.body.error === "subscription_required";
}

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
