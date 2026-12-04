import type { SubscriptionErrorCode } from "../contracts/codes.pure.ts";

export class SubscriptionsError extends Error {
  readonly code: SubscriptionErrorCode;

  constructor(code: SubscriptionErrorCode) {
    super(code);
    this.name = "SubscriptionsError";
    this.code = code;
  }
}

export interface Entitlement {
  active: boolean;
  expiresAt: string | null;
}

export interface StoredSubscription extends Entitlement {
  checkedAt: string;
}

export interface SubscriptionStore {
  get(accountId: string): Promise<StoredSubscription | null>;
  save(accountId: string, subscription: StoredSubscription): Promise<void>;
}

export interface RevenueCat {
  entitlement: (accountId: string) => Promise<Entitlement>;
}

export interface SubscriptionsContext {
  store: SubscriptionStore;
  revenueCat: RevenueCat;
  now: () => string;
}

export const recheckInactiveAfterMs = 60 * 1000;

function stillActive(subscription: Entitlement, now: number) {
  return (
    subscription.active &&
    (subscription.expiresAt === null || Date.parse(subscription.expiresAt) > now)
  );
}

async function checkStore(context: SubscriptionsContext, accountId: string) {
  const entitlement = await context.revenueCat.entitlement(accountId);
  const checked = { ...entitlement, checkedAt: context.now() };
  await context.store.save(accountId, checked);
  return entitlement;
}

export async function freshSubscription(context: SubscriptionsContext, accountId: string) {
  const entitlement = await checkStore(context, accountId);
  return stillActive(entitlement, Date.parse(context.now()))
    ? entitlement
    : { active: false, expiresAt: null };
}

export async function requireSubscription(context: SubscriptionsContext, accountId: string) {
  const now = Date.parse(context.now());
  const stored = await context.store.get(accountId);
  if (stored && stillActive(stored, now)) return;
  const recentlyChecked = stored && now - Date.parse(stored.checkedAt) < recheckInactiveAfterMs;
  const entitlement = recentlyChecked ? stored : await checkStore(context, accountId);
  if (!stillActive(entitlement, now)) throw new SubscriptionsError("subscription_required");
}
