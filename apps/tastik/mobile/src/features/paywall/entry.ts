import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding, opensOnPaywall } from "@tastik/client";
import type { Lists, ReceivedInvitation } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly lists: Lists | undefined;
  readonly invitations: readonly ReceivedInvitation[] | undefined;
  readonly onboarded: boolean | undefined;
}

export function entry({
  signedIn,
  verified,
  subscription,
  lists,
  invitations,
  onboarded,
}: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const account =
    ready && subscription && lists && invitations
      ? { subscription, lists, invitations }
      : undefined;
  const welcomes =
    account !== undefined && onboarded !== undefined && opensOnOnboarding(account, onboarded);
  const paywall = account !== undefined && !welcomes && opensOnPaywall(account);
  const firstScreen = !signedIn
    ? "/sign-in"
    : confirmsEmail
      ? "/verify-email"
      : welcomes
        ? "/welcome"
        : paywall
          ? "/subscribe"
          : "/";
  return {
    confirmsEmail,
    ready,
    reads: ready && !welcomes && !paywall,
    welcomes,
    firstScreen,
  } as const;
}
