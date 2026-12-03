import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { reopenAfterSubscribing, subscriptionKey } from "./subscription.ts";

export function refreshSubscriptionMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.subscription(),
    onSuccess: async (subscription, _input, _result, { client: queryClient }) => {
      queryClient.setQueryData(subscriptionKey, subscription);
      if (subscription.active) await reopenAfterSubscribing(queryClient);
    },
  });
}

export function useRefreshSubscription() {
  return useMutation(refreshSubscriptionMutationOptions(useTastikClient()));
}
