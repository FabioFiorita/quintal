import type { Subscription } from "@quintal/subscriptions/contracts";
import type { ApiErrorCode } from "@tastik/contracts";
import { TastikApiError } from "../../../errors.ts";

export interface LocalSubscriptionOptions {
  readonly subscribed?: boolean;
}

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
}

export function localSubscription(
  options: LocalSubscriptionOptions,
  runNext: (operation: "subscription") => Promise<void>,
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
    methods: {
      async subscription(signal?: AbortSignal): Promise<Subscription> {
        signal?.throwIfAborted();
        await runNext("subscription");
        requireAccount();
        return { active, expiresAt: null };
      },
    },
  };
}
