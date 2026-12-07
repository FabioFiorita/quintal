import type { PlanPeriod } from "../contracts/codes.pure.ts";
import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export interface SubscriptionWords {
  plans: Record<PlanPeriod, string>;
  renews(date: string): string;
  trialEnds(date: string): string;
  ends(date: string): string;
  forGood: string;
  none: string;
}

export interface SubscriptionSummary {
  /** Undefined until the subscription is known. */
  active: boolean | undefined;
  /** The plan's name, such as "Yearly plan", when the store says which it is. */
  plan: string | null;
  /** When it renews, ends or the free trial ends; null until that is known. */
  status: string | null;
}

export function subscriptionSummary({
  subscription,
  management,
  words,
  writeDate,
}: {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  words: SubscriptionWords;
  writeDate: (instant: string) => string;
}): SubscriptionSummary {
  if (!subscription) return { active: undefined, plan: null, status: null };
  if (!subscription.active) return { active: false, plan: null, status: words.none };
  if (subscription.expiresAt === null) return { active: true, plan: null, status: words.forGood };
  if (!management) return { active: true, plan: null, status: null };
  const date = writeDate(subscription.expiresAt);
  const status = !management.renews
    ? words.ends(date)
    : management.trial
      ? words.trialEnds(date)
      : words.renews(date);
  return {
    active: true,
    plan: management.plan === null ? null : words.plans[management.plan],
    status,
  };
}
