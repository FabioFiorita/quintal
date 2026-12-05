import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding } from "@tastik/client";
import type { Lists } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly subscription: Subscription | undefined;
  readonly lists: Lists | undefined;
  readonly onboarded: boolean | undefined;
}

export function entry({ signedIn, subscription, lists, onboarded }: EntryFacts) {
  const lapsed = signedIn && subscription?.active === false;
  const welcomes =
    signedIn &&
    subscription !== undefined &&
    lists !== undefined &&
    onboarded !== undefined &&
    opensOnOnboarding(subscription, lists, onboarded);
  const paywall = lapsed && !welcomes;
  const firstScreen = !signedIn ? "/sign-in" : welcomes ? "/welcome" : paywall ? "/subscribe" : "/";
  return { reads: signedIn && !lapsed, welcomes, paywall, firstScreen } as const;
}
