import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { refreshSubscriptionMutationOptions } from "../client/refresh-subscription.ts";
import { requiresSubscription } from "../client/requires-subscription.ts";
import type { Subscription } from "../contracts/schemas.ts";

export function openPaywall() {
  router.navigate("/subscribe");
}

export interface RefusedChange {
  readonly error: unknown;
  readonly queryClient: QueryClient;
  readonly refresh: ReturnType<typeof refreshSubscriptionMutationOptions>;
  readonly opensOnPaywall?: (subscription: Subscription) => boolean;
}

export async function openPaywallOnRefusal({
  error,
  queryClient,
  refresh,
  opensOnPaywall,
}: RefusedChange) {
  if (!requiresSubscription(error)) return;
  const subscription = await queryClient
    .getMutationCache()
    .build(queryClient, refresh)
    .execute()
    .catch(() => undefined);
  if (subscription && (subscription.active || opensOnPaywall?.(subscription))) return;
  openPaywall();
}
