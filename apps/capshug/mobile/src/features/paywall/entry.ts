import type { Subscription } from "@quintal/subscriptions/contracts";

export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly subscription: Subscription | undefined;
  readonly imported?: boolean;
  readonly medicineCount: number | undefined;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
  readonly returning: boolean;
}

export function entry({
  signedIn,
  verified,
  subscription,
  medicineCount,
  imported,
  reachedAccount,
  importing,
  returning,
}: EntryFacts) {
  const unconfirmed = signedIn && !verified;
  const ready = signedIn && verified;
  const imports = ready && importing;
  const settled = ready && !imports;
  const lapsed = settled && subscription?.active === false;
  const newcomer = lapsed && !imported && medicineCount === 0;
  const welcomesBack = !signedIn && returning;
  const welcomes = !signedIn || (reachedAccount && (unconfirmed || (newcomer && !returning)));
  const confirmsEmail = unconfirmed && !welcomes;
  function firstScreen() {
    if (welcomes) return "/onboarding";
    if (confirmsEmail) return "/verify-email";
    if (imports) return "/import";
    return newcomer ? "/subscribe" : "/";
  }
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    imports,
    lapsed,
    newcomer,
    welcomes,
    welcomesBack,
    reads: settled && !newcomer,
    firstScreen: firstScreen(),
  } as const;
}
