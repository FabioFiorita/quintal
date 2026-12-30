import { settleCachedQuery, startCachedChange, changeOptions, inNoLine } from "@quintal/api/client";
import { reopenAfterSubscribing, subscriptionKey, type ReadSubscription } from "./subscription.ts";

export function refreshSubscriptionMutationOptions(read: ReadSubscription, prefix: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: () => read(),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: async (subscription, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, subscriptionKey(prefix), change, subscription);
      if (subscription.active) await reopenAfterSubscribing(queryClient, prefix);
    },
  });
}
