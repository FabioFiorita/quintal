import { subscriptionHooks } from "@quintal/subscriptions/client";
import { useCapshugClient } from "../../provider.ts";

export const {
  refreshSubscriptionMutationOptions,
  subscriptionQueryOptions,
  useRefreshSubscription,
  useSubscription,
  useSubscriptionManagement,
} = subscriptionHooks(useCapshugClient, "capshug");
