import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding, opensOnPaywall } from "@tastik/client";
import type { Lists, ReceivedInvitation } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly lists: Lists | undefined;
  readonly invitations: readonly ReceivedInvitation[] | undefined;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
  readonly returning?: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  lists,
  invitations,
  reachedAccount,
  importing,
  returning = false,
}: EntryFacts) {
  const unconfirmed = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const account =
    ready && subscription && lists && invitations
      ? { subscription, lists, invitations }
      : undefined;
  const welcomesBack = !signedIn && returning;
  const welcomes =
    !signedIn ||
    (unconfirmed && reachedAccount) ||
    (!imports && account !== undefined && opensOnOnboarding(account, reachedAccount));
  const confirmsEmail = unconfirmed && !welcomes;
  const paywall = !imports && account !== undefined && !welcomes && opensOnPaywall(account);
  const firstScreen = !signedIn
    ? "/welcome"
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
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    reads: ready && !imports && !welcomes && !paywall,
    imports,
    welcomes,
    welcomesBack,
    firstScreen,
  } as const;
}
