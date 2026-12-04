export const subscriptionErrorCodes = [
  "subscription_required",
  "subscription_check_failed",
] as const;

export type SubscriptionErrorCode = (typeof subscriptionErrorCodes)[number];
