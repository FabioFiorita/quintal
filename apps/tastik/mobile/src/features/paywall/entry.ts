import type { Subscription } from "@quintal/subscriptions/contracts";
import { opensOnOnboarding, opensOnPaywall } from "@tastik/client";
import type { Lists } from "@tastik/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly subscription: Subscription | undefined;
  readonly lists: Lists | undefined;
  readonly onboarded: boolean | undefined;
}

export function entry({ signedIn, subscription, lists, onboarded }: EntryFacts) {
  const decided = signedIn && subscription !== undefined && lists !== undefined;
  const welcomes =
    decided && onboarded !== undefined && opensOnOnboarding(subscription, lists, onboarded);
  const paywall = decided && !welcomes && opensOnPaywall(subscription, lists);
  const firstScreen = !signedIn ? "/sign-in" : welcomes ? "/welcome" : paywall ? "/subscribe" : "/";
  return { reads: signedIn && !welcomes && !paywall, welcomes, firstScreen } as const;
}
