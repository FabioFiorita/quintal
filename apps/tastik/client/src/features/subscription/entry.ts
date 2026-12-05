import type { Subscription } from "@quintal/subscriptions/contracts";
import type { Lists } from "@tastik/contracts";

export function opensOnPaywall(subscription: Subscription, lists: Lists) {
  return !subscription.active && lists.length === 0;
}

export function opensOnOnboarding(
  subscription: Subscription,
  lists: Lists,
  onboardedOnDevice: boolean,
) {
  return opensOnPaywall(subscription, lists) && !onboardedOnDevice;
}
