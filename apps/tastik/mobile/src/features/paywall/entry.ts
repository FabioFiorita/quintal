import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding, opensOnPaywall } from "@tastik/client";
import type { Lists } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly lists: Lists | undefined;
  readonly onboarded: boolean | undefined;
}

export function entry({ signedIn, verified, subscription, lists, onboarded }: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const decided = ready && subscription !== undefined && lists !== undefined;
  const welcomes =
    decided && onboarded !== undefined && opensOnOnboarding(subscription, lists, onboarded);
  const paywall = decided && !welcomes && opensOnPaywall(subscription, lists);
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
