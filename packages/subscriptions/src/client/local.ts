import { localControls } from "@quintal/api/client/local";
import type { AccountOperation, AccountProduct } from "@quintal/auth/client";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import type { PlanPeriod, Store } from "../contracts/codes.pure.ts";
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

type SubscriptionOperation = "subscription" | "subscriptionManagement";

interface LocalSubscriptionProduct {
  refused(status: 402, body: { readonly error: "subscription_required" }): Error;
  runNext(operation: SubscriptionOperation): Promise<void>;
  requireAccount(): void;
}

const localPortalUrl = "https://portal.revenuecat.local/subscription";
const appStoreUrl = "https://apps.apple.com/account/subscriptions";

function localSubscription(options: LocalSubscriptionOptions, product: LocalSubscriptionProduct) {
  let active = options.subscribed ?? true;
  let current: Required<LocalPlan> = {
    plan: options.subscribedPlan ?? (options.subscribedUntil ? "yearly" : null),
    trial: options.inFreeTrial ?? false,
    until: options.subscribedUntil ?? null,
  };

  return {
    active: () => active,
    inFreeTrial: () => active && current.trial,
    requireSubscription() {
      if (!active) throw product.refused(402, { error: "subscription_required" });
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

interface LocalProduct {
  readonly accountProduct: AccountProduct;
  readonly failures: Pick<LocalSubscriptionProduct, "refused">;
}

export interface LocalSessionOptions extends LocalAccountOptions, LocalSubscriptionOptions {}

export function localSession<Operation extends string>(
  { accountProduct, failures }: LocalProduct,
  options: LocalSessionOptions,
) {
  const origin = `http://${accountProduct.name.toLowerCase()}.local`;
  const { runNext, holdNext, failNext } = localControls<
    Operation | AccountOperation | SubscriptionOperation
  >();
  const account = localAccount(options, { ...accountProduct, origin }, runNext);
  const subscription = localSubscription(options, {
    refused: (status, body) => failures.refused(status, body),
    runNext,
    requireAccount: () => account.requireAccount(),
  });
  return {
    origin,
    account,
    subscription,
    runNext,
    methods: { ...account.methods, ...subscription.methods },
    controls: {
      holdNext,
      failNext,
      lastEmail: account.lastEmail,
      anotherDevice: account.anotherDevice,
      openLink: account.openLink,
      subscribe: subscription.subscribe,
      lapse: subscription.lapse,
    },
  };
}
