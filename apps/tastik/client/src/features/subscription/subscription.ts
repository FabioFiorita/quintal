import { subscriptionHooks } from "@quintal/subscriptions/client";
import { useTastikClient } from "../../provider.ts";

export const {
  refreshSubscriptionMutationOptions,
  subscriptionQueryOptions,
  useRefreshSubscription,
  useSubscription,
  useSubscriptionManagement,
} = subscriptionHooks(useTastikClient, "tastik");
