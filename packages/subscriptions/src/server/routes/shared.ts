import type { SignedInDependencies } from "@quintal/api/server";
import type { RevenueCat, SubscriptionsContext, SubscriptionStore } from "../domain.ts";

export interface SubscriptionsDependencies extends SignedInDependencies {
  subscriptions: SubscriptionStore;
  revenueCat: RevenueCat;
  now: () => string;
  revenueCatWebhookSecret?: string;
}

export function subscriptionsContext(env: SubscriptionsDependencies): SubscriptionsContext {
  return { store: env.subscriptions, revenueCat: env.revenueCat, now: env.now };
}
