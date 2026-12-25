import { CodedError } from "@quintal/api/contracts/rules";
import type { PlanPeriod, Store, SubscriptionErrorCode } from "../contracts/codes.pure.ts";

const statusFor: Record<SubscriptionErrorCode, 402 | 503> = {
  subscription_required: 402,
  subscription_check_failed: 503,
};

export class SubscriptionsError extends CodedError<SubscriptionErrorCode> {
  override name = "SubscriptionsError";
  readonly status = statusFor[this.code];
}

export interface Entitlement {
  active: boolean;
  expiresAt: string | null;
}

export interface StoredSubscription extends Entitlement {
  checkedAt: string;
}

export interface Reader {
  locale: string;
  timeZone: string | null;
}

export interface SubscriptionStore {
  existingAccounts(ids: readonly string[]): Promise<string[]>;
  get(accountId: string): Promise<StoredSubscription | null>;
  save(accountId: string, subscription: StoredSubscription): Promise<void>;
  rememberReader(accountId: string, reader: Reader): Promise<void>;
}

export interface StoreSubscription {
  id: string;
  store: Store;
  givesAccess: boolean;
  renews: boolean;
  trialing: boolean;
  managementUrl: string | null;
  productId: string | null;
  periodEndsAt: string | null;
}

export interface RevenueCat {
  entitlement: (accountId: string) => Promise<Entitlement>;
  subscriptions: (accountId: string) => Promise<StoreSubscription[]>;
  plan: (productId: string) => Promise<PlanPeriod | null>;
  portalLink: (subscriptionId: string) => Promise<string>;
  cancel: (subscriptionId: string) => Promise<void>;
  deleteCustomer: (accountId: string) => Promise<void>;
}

export interface SubscriptionsContext {
  store: SubscriptionStore;
  revenueCat: RevenueCat;
  now: () => string;
}

export const recheckInactiveAfterMs = 60 * 1000;
export const graceRecheckMs = 60 * 60 * 1000;

function stillActive(subscription: Entitlement, now: number) {
  return (
    subscription.active &&
    (subscription.expiresAt === null || Date.parse(subscription.expiresAt) > now)
  );
}

async function lastKnownEnd(context: SubscriptionsContext, accountId: string, now: string) {
  const stored = await context.store.get(accountId);
  if (!stored) return null;
  if (stored.expiresAt === null) return stored.active ? now : null;
  return Date.parse(stored.expiresAt) <= Date.parse(now) ? stored.expiresAt : now;
}

function listedInGrace(entitlement: Entitlement, now: string): Entitlement {
  if (!entitlement.active || entitlement.expiresAt === null) return entitlement;
  if (Date.parse(entitlement.expiresAt) > Date.parse(now)) return entitlement;
  return { active: true, expiresAt: new Date(Date.parse(now) + graceRecheckMs).toISOString() };
}

async function checkStore(context: SubscriptionsContext, accountId: string) {
  const now = context.now();
  const entitlement = listedInGrace(await context.revenueCat.entitlement(accountId), now);
  const kept = entitlement.active
    ? entitlement
    : { active: false, expiresAt: await lastKnownEnd(context, accountId, now) };
  await context.store.save(accountId, { ...kept, checkedAt: now });
  return entitlement;
}

export function entitled(subscription: Entitlement | null, now: string) {
  return subscription !== null && stillActive(subscription, Date.parse(now));
}

export async function freshSubscription(context: SubscriptionsContext, accountId: string) {
  const entitlement = await checkStore(context, accountId);
  return stillActive(entitlement, Date.parse(context.now()))
    ? entitlement
    : { active: false, expiresAt: null };
}

function recentlyInactive(stored: StoredSubscription | null, now: number) {
  return (
    stored !== null && !stored.active && now - Date.parse(stored.checkedAt) < recheckInactiveAfterMs
  );
}

export async function requireSubscription(context: SubscriptionsContext, accountId: string) {
  const now = Date.parse(context.now());
  const stored = await context.store.get(accountId);
  if (stored && stillActive(stored, now)) return;
  if (recentlyInactive(stored, now) || !stillActive(await checkStore(context, accountId), now)) {
    throw new SubscriptionsError("subscription_required");
  }
}

export async function confirmedLapsed(context: SubscriptionsContext, accountId: string) {
  const now = Date.parse(context.now());
  const stored = await context.store.get(accountId);
  if (stored && stillActive(stored, now)) return false;
  if (recentlyInactive(stored, now)) return true;
  try {
    return !stillActive(await checkStore(context, accountId), now);
  } catch (error) {
    if (error instanceof SubscriptionsError) return false;
    throw error;
  }
}

export const appStoreSubscriptionsUrl = "https://apps.apple.com/account/subscriptions";

async function managementUrl(revenueCat: RevenueCat, subscription: StoreSubscription) {
  if (subscription.store === "web") return revenueCat.portalLink(subscription.id);
  if (subscription.store === "app_store") {
    return subscription.managementUrl ?? appStoreSubscriptionsUrl;
  }
  return subscription.managementUrl;
}

async function planIfRevenueCatSays(revenueCat: RevenueCat, { productId }: StoreSubscription) {
  if (productId === null) return null;
  try {
    return await revenueCat.plan(productId);
  } catch (error) {
    if (error instanceof SubscriptionsError) return null;
    throw error;
  }
}

export async function subscriptionManagement(revenueCat: RevenueCat, accountId: string) {
  const subscriptions = await revenueCat.subscriptions(accountId);
  const current = subscriptions.find((subscription) => subscription.givesAccess);
  if (!current) return { store: null, renews: false, url: null, plan: null, trial: false };
  const [url, plan] = await Promise.all([
    managementUrl(revenueCat, current),
    planIfRevenueCatSays(revenueCat, current),
  ]);
  return { store: current.store, renews: current.renews, url, plan, trial: current.trialing };
}

export async function inFreeTrial(revenueCat: RevenueCat, accountId: string) {
  const subscriptions = await revenueCat.subscriptions(accountId);
  return subscriptions.some((subscription) => subscription.givesAccess && subscription.trialing);
}

export async function forgetCustomer(revenueCat: RevenueCat, accountId: string) {
  const subscriptions = await revenueCat.subscriptions(accountId);
  for (const subscription of subscriptions) {
    if (subscription.store === "web" && subscription.renews) {
      await revenueCat.cancel(subscription.id);
    }
  }
  await revenueCat.deleteCustomer(accountId);
}
