import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly reachedAccount: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  medicineCount,
  reachedAccount,
}: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const lapsed = ready && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const welcomes = !signedIn || (newcomer && reachedAccount);
  const firstScreen = welcomes
    ? "/onboarding"
    : confirmsEmail
      ? "/verify-email"
      : newcomer
        ? "/subscribe"
        : "/";
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    lapsed,
    newcomer,
    welcomes,
    reads: ready && !newcomer,
    firstScreen,
  } as const;
}
