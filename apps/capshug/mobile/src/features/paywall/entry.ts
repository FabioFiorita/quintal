import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly onboarded: boolean;
}

export function entry({ signedIn, subscription, medicineCount, onboarded }: EntryFacts) {
  const lapsed = signedIn && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const firstScreen = !signedIn
    ? "/sign-in"
    : newcomer
      ? onboarded
        ? "/subscribe"
        : "/onboarding"
      : "/";
  return { lapsed, newcomer, reads: signedIn && !newcomer, firstScreen } as const;
}
