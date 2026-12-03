import type { SubscriptionsContext, SubscriptionsErrorCode } from "../domain.ts";

export interface SubscriptionsDependencies {
  subscriptions: SubscriptionsContext["store"];
  entitlement: SubscriptionsContext["entitlement"];
  now: () => string;
  accountId: (request: Request) => Promise<string | null>;
}

export const subscriptionStatus: Record<SubscriptionsErrorCode, 402 | 503> = {
  subscription_required: 402,
  subscription_check_failed: 503,
};

export function subscriptionsContext(env: SubscriptionsDependencies): SubscriptionsContext {
  return { store: env.subscriptions, entitlement: env.entitlement, now: env.now };
}
