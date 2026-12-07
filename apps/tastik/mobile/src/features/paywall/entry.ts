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
  readonly importing: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  lists,
  invitations,
  onboarded,
  importing,
}: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const account =
    ready && subscription && lists && invitations
      ? { subscription, lists, invitations }
      : undefined;
  const welcomes =
    !imports &&
    account !== undefined &&
    onboarded !== undefined &&
    opensOnOnboarding(account, onboarded);
  const paywall = !imports && account !== undefined && !welcomes && opensOnPaywall(account);
  const firstScreen = !signedIn
    ? "/sign-in"
    : confirmsEmail
      ? "/verify-email"
      : imports
        ? "/import"
        : welcomes
          ? "/welcome"
          : paywall
            ? "/subscribe"
            : "/";
  return {
    confirmsEmail,
    ready,
    reads: ready && !imports && !welcomes && !paywall,
    imports,
    welcomes,
    firstScreen,
  } as const;
}
