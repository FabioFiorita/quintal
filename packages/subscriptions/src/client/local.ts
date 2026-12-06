import type { Store, SubscriptionErrorCode } from "../contracts/codes.pure.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export interface LocalSubscriptionOptions {
  readonly subscribed?: boolean;
  readonly subscribedThrough?: Store;
  readonly subscribedUntil?: string | null;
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

  return {
    active: () => active,
    requireSubscription() {
      if (!active) throw product.refused(402, "subscription_required");
    },
    subscribe: () => {
      active = true;
    },
    lapse: () => {
      active = false;
    },
    methods: {
      async subscription(signal?: AbortSignal): Promise<Subscription> {
        signal?.throwIfAborted();
        await product.runNext("subscription");
        product.requireAccount();
        return { active, expiresAt: active ? (options.subscribedUntil ?? null) : null };
      },
      async subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement> {
        signal?.throwIfAborted();
        await product.runNext("subscriptionManagement");
        product.requireAccount();
        if (!active) return { store: null, renews: false, url: null };
        const store = options.subscribedThrough ?? "app_store";
        return { store, renews: true, url: store === "web" ? localPortalUrl : appStoreUrl };
      },
    },
  };
}
