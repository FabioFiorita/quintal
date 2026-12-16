import type { Subscription } from "@quintal/subscriptions/contracts";
import type { V4ActiveLists, Lists, ReceivedInvitation } from "@tastik/contracts";

export interface AccountAtEntry {
  readonly v4ActiveLists?: V4ActiveLists | null;
  readonly subscription: Subscription;
  readonly lists: Lists;
  readonly invitations: readonly ReceivedInvitation[];
}

export function opensOnPaywall({
  subscription,
  lists,
  invitations,
  v4ActiveLists,
}: AccountAtEntry) {
  return !v4ActiveLists && !subscription.active && lists.length === 0 && invitations.length === 0;
}

export function opensOnOnboarding(account: AccountAtEntry, reachedAccountOnDevice: boolean) {
  return opensOnPaywall(account) && reachedAccountOnDevice;
}
