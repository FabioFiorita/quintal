import { clientHooks } from "@quintal/api/client";
import { useQuery } from "@tanstack/react-query";
import { refreshSubscriptionMutationOptions } from "./refresh-subscription.ts";
import {
  subscriptionManagementQueryOptions,
  subscriptionQueryOptions,
  type ReadSubscription,
  type ReadSubscriptionManagement,
} from "./subscription.ts";

export interface SubscriptionClient {
  readonly subscription: ReadSubscription;
  readonly subscriptionManagement: ReadSubscriptionManagement;
}

export function subscriptionHooks(useClient: () => SubscriptionClient, prefix: string) {
  const { change } = clientHooks(useClient);
  const query = (client: SubscriptionClient) =>
    subscriptionQueryOptions((signal) => client.subscription(signal), prefix);
  const refresh = (client: SubscriptionClient) =>
    refreshSubscriptionMutationOptions(() => client.subscription(), prefix);
  const management = (client: SubscriptionClient) =>
    subscriptionManagementQueryOptions((signal) => client.subscriptionManagement(signal), prefix);
  return {
    subscriptionQueryOptions: query,
    refreshSubscriptionMutationOptions: refresh,
    useSubscription: () => useQuery(query(useClient())),
    useSubscriptionManagement: () => useQuery(management(useClient())),
    useRefreshSubscription: change(refresh),
  };
}
