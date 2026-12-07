import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly onboarded: boolean;
  readonly importing: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  medicineCount,
  onboarded,
  importing,
}: EntryFacts) {
  const confirmsEmail = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const lapsed = ready && !imports && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const firstScreen = !signedIn
    ? "/sign-in"
    : confirmsEmail
      ? "/verify-email"
      : imports
        ? "/import"
        : newcomer
          ? onboarded
            ? "/subscribe"
            : "/onboarding"
          : "/";
  return {
    confirmsEmail,
    ready,
    imports,
    lapsed,
    newcomer,
    reads: ready && !imports && !newcomer,
    firstScreen,
  } as const;
}
