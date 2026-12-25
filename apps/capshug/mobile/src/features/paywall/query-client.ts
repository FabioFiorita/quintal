import { capshug, createCapshugQueryClient, type CapshugClient } from "@capshug/client";
import { openPaywallOnRefusal } from "@quintal/subscriptions/mobile";

export function createAppQueryClient(client: CapshugClient) {
  const queryClient = createCapshugQueryClient(client, {
    onError: (error) =>
      void openPaywallOnRefusal({
        error,
        queryClient,
        refresh: capshug.refreshSubscriptionMutationOptions(client),
      }),
  });
  return queryClient;
}
