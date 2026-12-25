import { SubscriptionsError } from "../contracts/subscriptions-error.pure.ts";
import { planPeriods, type PlanPeriod, type Store } from "../contracts/codes.pure.ts";
import {
  appStoreSubscriptionsUrl,
  type Entitlement,
  type RevenueCat,
  type StoreSubscription,
} from "./domain.ts";

const localPortal = "https://portal.revenuecat.local/";

export function createLocalRevenueCat() {
  function reachable() {
    if (local.unreachable) throw new SubscriptionsError("subscription_check_failed");
  }
  const idOf = (accountId: string) => `local-${accountId}`;

  const local = {
    subscribeEveryone: false,
    subscribers: new Map<string, string | null>(),
    stores: new Map<string, Store>(),
    plans: new Map<string, PlanPeriod>(),
    trials: new Set<string>(),
    cancelled: new Set<string>(),
    ended: new Set<string>(),
    deleted: [] as string[],
    unreachable: false,
    checks: 0,
    revenueCat: {
      async entitlement(accountId: string): Promise<Entitlement> {
        local.checks += 1;
        reachable();
        if (local.subscribers.has(accountId) && !local.ended.has(accountId)) {
          return { active: true, expiresAt: local.subscribers.get(accountId) ?? null };
        }
        return { active: local.subscribeEveryone, expiresAt: null };
      },
      async subscriptions(accountId: string): Promise<StoreSubscription[]> {
        reachable();
        if (!local.subscribers.has(accountId)) return [];
        const id = idOf(accountId);
        const store = local.stores.get(accountId) ?? "app_store";
        const expiresAt = local.subscribers.get(accountId) ?? null;
        const ended = local.ended.has(accountId);
        return [
          {
            id,
            store,
            givesAccess: !ended,
            renews: expiresAt !== null && !ended && !local.cancelled.has(id),
            trialing: local.trials.has(accountId) && !ended,
            managementUrl: store === "app_store" ? appStoreSubscriptionsUrl : null,
            productId:
              local.subscribers.get(accountId) === null
                ? null
                : `local-${local.plans.get(accountId) ?? "yearly"}`,
            periodEndsAt: expiresAt,
          },
        ];
      },
      async plan(productId: string) {
        reachable();
        return planPeriods.find((period) => productId === `local-${period}`) ?? null;
      },
      async portalLink(subscriptionId: string) {
        reachable();
        return `${localPortal}${subscriptionId}`;
      },
      async cancel(subscriptionId: string) {
        reachable();
        local.cancelled.add(subscriptionId);
      },
      async deleteCustomer(accountId: string) {
        reachable();
        local.subscribers.delete(accountId);
        local.stores.delete(accountId);
        local.plans.delete(accountId);
        local.trials.delete(accountId);
        local.deleted.push(accountId);
      },
    } satisfies RevenueCat,
    subscribe: (
      accountId: string,
      expiresAt: string | null = null,
      store: Store = "app_store",
      trialing = false,
      plan: PlanPeriod = "yearly",
    ) => {
      local.subscribers.set(accountId, expiresAt);
      local.stores.set(accountId, store);
      local.plans.set(accountId, plan);
      local.ended.delete(accountId);
      local.cancelled.delete(idOf(accountId));
      if (trialing) local.trials.add(accountId);
      else local.trials.delete(accountId);
    },
    stopRenewing: (accountId: string) => {
      local.cancelled.add(idOf(accountId));
    },
    end: (accountId: string) => {
      local.ended.add(accountId);
    },
    reset: () => {
      local.subscribeEveryone = false;
      local.subscribers.clear();
      local.stores.clear();
      local.plans.clear();
      local.trials.clear();
      local.cancelled.clear();
      local.ended.clear();
      local.deleted.length = 0;
      local.unreachable = false;
      local.checks = 0;
    },
  };
  return local;
}

export type LocalRevenueCat = ReturnType<typeof createLocalRevenueCat>;
