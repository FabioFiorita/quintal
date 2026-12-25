import { refusedWith } from "@quintal/api/client";

export function requiresSubscription(error: unknown) {
  return refusedWith(error, "subscription_required");
}
