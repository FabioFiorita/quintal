import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly medicineCount: number | undefined;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
  readonly returning: boolean;
  readonly carriedOver: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  medicineCount,
  reachedAccount,
  importing,
  returning,
  carriedOver: syncedOver,
}: EntryFacts) {
  const unconfirmed = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const lapsed = ready && !imports && subscription?.active === false;
  const newcomer = lapsed && medicineCount === 0;
  const carriedOver = ready && !imports && syncedOver && subscription?.active === true;
  const welcomesBack = !signedIn && returning;
  const welcomes = !signedIn || (reachedAccount && (unconfirmed || (newcomer && !returning)));
  const confirmsEmail = unconfirmed && !welcomes;
  const firstScreen = welcomes
    ? "/onboarding"
    : confirmsEmail
      ? "/verify-email"
      : imports
        ? "/import"
        : carriedOver
          ? "/kept-purchase"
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
    welcomesBack,
    carriedOver,
    reads: ready && !imports && !newcomer && !carriedOver,
    firstScreen,
  } as const;
}
