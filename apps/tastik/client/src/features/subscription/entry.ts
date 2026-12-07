import type { Subscription } from "@quintal/subscriptions/contracts";
import type { Lists, ReceivedInvitation } from "@tastik/contracts";

export interface AccountAtEntry {
  readonly subscription: Subscription;
  readonly lists: Lists;
  readonly invitations: readonly ReceivedInvitation[];
}

export function opensOnPaywall({ subscription, lists, invitations }: AccountAtEntry) {
  return !subscription.active && lists.length === 0 && invitations.length === 0;
}

export function opensOnOnboarding(account: AccountAtEntry, reachedAccountOnDevice: boolean) {
  return opensOnPaywall(account) && reachedAccountOnDevice;
}
