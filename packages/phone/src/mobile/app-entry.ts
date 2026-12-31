export interface AppEntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly reachedAccount: boolean;
}

export function appEntry({ signedIn, verified, reachedAccount }: AppEntryFacts) {
  const ready = signedIn && verified;
  const welcomes = !signedIn || reachedAccount;
  const confirmsEmail = signedIn && !verified && !welcomes;
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    welcomes,
    reads: ready && !welcomes,
    firstScreen: welcomes ? "/welcome" : confirmsEmail ? "/verify-email" : "/",
  };
}

export type AppEntry = ReturnType<typeof appEntry>;
