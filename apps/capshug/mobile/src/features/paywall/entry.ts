import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  medicineCount,
  reachedAccount,
  importing,
}: EntryFacts) {
  const unconfirmed = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const lapsed = ready && !imports && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const welcomes = !signedIn || ((newcomer || unconfirmed) && reachedAccount);
  const confirmsEmail = unconfirmed && !welcomes;
  const firstScreen = welcomes
    ? "/onboarding"
    : confirmsEmail
      ? "/verify-email"
      : imports
        ? "/import"
        : newcomer
          ? "/subscribe"
          : "/";
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    imports,
    lapsed,
    newcomer,
    welcomes,
    reads: ready && !imports && !newcomer,
    firstScreen,
  } as const;
}
