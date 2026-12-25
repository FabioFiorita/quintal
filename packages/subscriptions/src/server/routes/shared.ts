import { AccountRefused } from "@quintal/api/contracts/rules";
import { describeErrors, type SignedInDependencies } from "@quintal/api/server";
import { subscriptionCheckErrorSchema } from "../../contracts/schemas.ts";
import type { RevenueCat, SubscriptionsContext, SubscriptionStore } from "../domain.ts";

export interface SubscriptionsDependencies extends SignedInDependencies {
  subscriptions: SubscriptionStore;
  revenueCat: RevenueCat;
  now: () => string;
  revenueCatWebhookSecret?: string;
}

export function subscriptionsContext(env: SubscriptionsDependencies): SubscriptionsContext {
  return { store: env.subscriptions, revenueCat: env.revenueCat, now: env.now };
}

export const checkErrors = describeErrors(subscriptionCheckErrorSchema, {
  401: "Not signed in",
  429: "Too many requests for this account",
  503: "The subscription couldn't be checked; try again",
});

export async function accountWithinLimit(env: SubscriptionsDependencies, request: Request) {
  const accountId = await env.accountId(request);
  if (!accountId) throw new AccountRefused("not_signed_in");
  if (!(await env.allowChange(accountId))) throw new AccountRefused("too_many_changes");
  return accountId;
}
