export const subscriptionErrorCodes = [
  "subscription_required",
  "subscription_check_failed",
] as const;

export type SubscriptionErrorCode = (typeof subscriptionErrorCodes)[number];

export const stores = ["app_store", "web", "other"] as const;

export type Store = (typeof stores)[number];
