import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import { reopenAfterSubscribing, subscriptionKey, type ReadSubscription } from "./subscription.ts";

export function refreshSubscriptionMutationOptions(read: ReadSubscription, prefix: string) {
  return mutationOptions({
    mutationFn: () => read(),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: async (subscription, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, subscriptionKey(prefix), change, subscription);
      if (subscription.active) await reopenAfterSubscribing(queryClient, prefix);
    },
  });
}
