import {
  refreshSubscriptionMutationOptions as refreshOptions,
  subscriptionManagementQueryOptions as managementOptions,
  subscriptionQueryOptions as queryOptions,
} from "@quintal/subscriptions/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

const prefix = "capshug";

export function subscriptionQueryOptions(client: CapshugClient) {
  return queryOptions((signal) => client.subscription(signal), prefix);
}

export function refreshSubscriptionMutationOptions(client: CapshugClient) {
  return refreshOptions(() => client.subscription(), prefix);
}

export function subscriptionManagementQueryOptions(client: CapshugClient) {
  return managementOptions((signal) => client.subscriptionManagement(signal), prefix);
}

export function useSubscriptionManagement() {
  return useQuery(subscriptionManagementQueryOptions(useCapshugClient()));
}

export function useSubscription() {
  return useQuery(subscriptionQueryOptions(useCapshugClient()));
}

export function useRefreshSubscription() {
  return useMutation(refreshSubscriptionMutationOptions(useCapshugClient()));
}
