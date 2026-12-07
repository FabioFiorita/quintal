import type { PlanPeriod, Store, SubscriptionErrorCode } from "../contracts/codes.pure.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export interface LocalPlan {
  readonly plan?: PlanPeriod | null;
  readonly trial?: boolean;
  readonly until?: string | null;
}

export interface LocalSubscriptionOptions {
  readonly subscribed?: boolean;
  readonly subscribedThrough?: Store;
  readonly subscribedUntil?: string | null;
  readonly subscribedPlan?: PlanPeriod | null;
  readonly inFreeTrial?: boolean;
}

export interface LocalSubscriptionProduct {
  refused(status: 402, code: Extract<SubscriptionErrorCode, "subscription_required">): Error;
  runNext(operation: "subscription" | "subscriptionManagement"): Promise<void>;
  requireAccount(): void;
}

export const localPortalUrl = "https://portal.revenuecat.local/subscription";
const appStoreUrl = "https://apps.apple.com/account/subscriptions";

export function localSubscription(
  options: LocalSubscriptionOptions,
  product: LocalSubscriptionProduct,
) {
  let active = options.subscribed ?? true;
  let current: Required<LocalPlan> = {
    plan: options.subscribedPlan ?? (options.subscribedUntil ? "yearly" : null),
    trial: options.inFreeTrial ?? false,
    until: options.subscribedUntil ?? null,
  };

  return {
    active: () => active,
    requireSubscription() {
      if (!active) throw product.refused(402, "subscription_required");
    },
    subscribe: (plan?: LocalPlan) => {
      active = true;
      if (plan) {
        current = {
          plan: plan.plan ?? null,
          trial: plan.trial ?? false,
          until: plan.until ?? null,
        };
      }
    },
    lapse: () => {
      active = false;
    },
    methods: {
      async subscription(signal?: AbortSignal): Promise<Subscription> {
        signal?.throwIfAborted();
        await product.runNext("subscription");
        product.requireAccount();
        return { active, expiresAt: active ? current.until : null };
      },
      async subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement> {
        signal?.throwIfAborted();
        await product.runNext("subscriptionManagement");
        product.requireAccount();
        if (!active) return { store: null, renews: false, url: null, plan: null, trial: false };
        const store = options.subscribedThrough ?? "app_store";
        return {
          store,
          renews: true,
          url: store === "web" ? localPortalUrl : appStoreUrl,
          plan: current.plan,
          trial: current.trial,
        };
      },
    },
  };
}
