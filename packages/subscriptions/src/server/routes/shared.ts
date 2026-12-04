import type { SubscriptionErrorCode } from "../../contracts/codes.pure.ts";
import type { RevenueCat, SubscriptionsContext, SubscriptionStore } from "../domain.ts";

export interface SubscriptionsDependencies {
  subscriptions: SubscriptionStore;
  revenueCat: RevenueCat;
  now: () => string;
  accountId: (request: Request) => Promise<string | null>;
}

export const subscriptionStatus: Record<SubscriptionErrorCode, 402 | 503> = {
  subscription_required: 402,
  subscription_check_failed: 503,
};

export function subscriptionsContext(env: SubscriptionsDependencies): SubscriptionsContext {
  return { store: env.subscriptions, revenueCat: env.revenueCat, now: env.now };
}
