import { SubscriptionsError, type Entitlement, type RevenueCat } from "./domain.ts";

export function createLocalRevenueCat() {
  const local = {
    subscribeEveryone: false,
    subscribers: new Map<string, string | null>(),
    unreachable: false,
    checks: 0,
    revenueCat: {
      async entitlement(accountId: string): Promise<Entitlement> {
        local.checks += 1;
        if (local.unreachable) throw new SubscriptionsError("subscription_check_failed");
        if (local.subscribers.has(accountId)) {
          return { active: true, expiresAt: local.subscribers.get(accountId) ?? null };
        }
        return { active: local.subscribeEveryone, expiresAt: null };
      },
    } satisfies RevenueCat,
    subscribe: (accountId: string, expiresAt: string | null = null) => {
      local.subscribers.set(accountId, expiresAt);
    },
    reset: () => {
      local.subscribeEveryone = false;
      local.subscribers.clear();
      local.unreachable = false;
      local.checks = 0;
    },
  };
  return local;
}

export type LocalRevenueCat = ReturnType<typeof createLocalRevenueCat>;
