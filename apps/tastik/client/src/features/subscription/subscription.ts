import {
  refreshSubscriptionMutationOptions as refreshOptions,
  subscriptionManagementQueryOptions as managementOptions,
  subscriptionQueryOptions as queryOptions,
} from "@quintal/subscriptions/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

const prefix = "tastik";

export function subscriptionQueryOptions(client: TastikClient) {
  return queryOptions((signal) => client.subscription(signal), prefix);
}

export function refreshSubscriptionMutationOptions(client: TastikClient) {
  return refreshOptions(() => client.subscription(), prefix);
}

export function subscriptionManagementQueryOptions(client: TastikClient) {
  return managementOptions((signal) => client.subscriptionManagement(signal), prefix);
}

export function useSubscriptionManagement() {
  return useQuery(subscriptionManagementQueryOptions(useTastikClient()));
}

export function useSubscription() {
  return useQuery(subscriptionQueryOptions(useTastikClient()));
}

export function useRefreshSubscription() {
  return useMutation(refreshSubscriptionMutationOptions(useTastikClient()));
}
