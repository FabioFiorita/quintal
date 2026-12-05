import type { Store, Subscription, SubscriptionManagement } from "@quintal/subscriptions/contracts";
import type { ApiErrorCode } from "@tastik/contracts";
import { TastikApiError } from "../../../errors.ts";

export interface LocalSubscriptionOptions {
  readonly subscribed?: boolean;
  readonly subscribedThrough?: Store;
}

export const localPortalUrl = "https://portal.revenuecat.local/subscription";
const appStoreUrl = "https://apps.apple.com/account/subscriptions";

function fail(status: number, error: Exclude<ApiErrorCode, "ai_limit_reached">): never {
  throw new TastikApiError(status, { error });
}

export function localSubscription(
  options: LocalSubscriptionOptions,
  runNext: (operation: "subscription" | "subscriptionManagement") => Promise<void>,
  requireAccount: () => void,
) {
  let active = options.subscribed ?? true;

  return {
    requireSubscription() {
      if (!active) fail(402, "subscription_required");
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
        await runNext("subscription");
        requireAccount();
        return { active, expiresAt: null };
      },
      async subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement> {
        signal?.throwIfAborted();
        await runNext("subscriptionManagement");
        requireAccount();
        if (!active) return { store: null, renews: false, url: null };
        const store = options.subscribedThrough ?? "app_store";
        return { store, renews: true, url: store === "web" ? localPortalUrl : appStoreUrl };
      },
    },
  };
}
