import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly onboarded: boolean;
}

export function entry({ signedIn, verified, subscription, medicineCount, onboarded }: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const lapsed = ready && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const firstScreen = !signedIn
    ? "/sign-in"
    : confirmsEmail
      ? "/verify-email"
      : newcomer
        ? onboarded
          ? "/subscribe"
          : "/onboarding"
        : "/";
  return {
    confirmsEmail,
    ready,
    lapsed,
    newcomer,
    reads: ready && !newcomer,
    firstScreen,
  } as const;
}
