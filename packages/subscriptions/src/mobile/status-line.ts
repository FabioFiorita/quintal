import type { Subscription, SubscriptionManagement } from "../contracts/schemas.ts";

export interface SubscriptionStatusWords {
  renews(date: string): string;
  ends(date: string): string;
  forGood: string;
  none: string;
}

export function subscriptionStatusLine({
  subscription,
  management,
  words,
  writeDate,
}: {
  subscription: Subscription | undefined;
  management: SubscriptionManagement | undefined;
  words: SubscriptionStatusWords;
  writeDate: (instant: string) => string;
}): string | null {
  if (!subscription) return null;
  if (!subscription.active) return words.none;
  if (subscription.expiresAt === null) return words.forGood;
  if (!management) return null;
  const date = writeDate(subscription.expiresAt);
  return management.renews ? words.renews(date) : words.ends(date);
}
