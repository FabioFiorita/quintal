import { mutationOptions } from "@tanstack/react-query";
import { reopenAfterSubscribing, subscriptionKey, type ReadSubscription } from "./subscription.ts";

export function refreshSubscriptionMutationOptions(read: ReadSubscription, prefix: string) {
  return mutationOptions({
    mutationFn: () => read(),
    onSuccess: async (subscription, _input, _result, { client: queryClient }) => {
      queryClient.setQueryData(subscriptionKey(prefix), subscription);
      if (subscription.active) await reopenAfterSubscribing(queryClient, prefix);
    },
  });
}
