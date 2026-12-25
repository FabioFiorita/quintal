export interface EntryFacts {
  readonly signedIn: boolean;
  readonly verified: boolean;
  readonly reachedAccount: boolean;
  readonly importing: boolean;
  readonly returning: boolean;
  readonly newcomer: boolean;
  readonly returningSkipsWelcome: boolean;
}

export function entry({
  signedIn,
  verified,
  reachedAccount,
  importing,
  returning,
  newcomer,
  returningSkipsWelcome,
}: EntryFacts) {
  const ready = signedIn && verified;
  const unconfirmed = signedIn && !verified;
  const imports = ready && importing;
  const needsPlan = ready && !imports && newcomer;
  const startsOver = needsPlan && !(returning && returningSkipsWelcome);
  const welcomes = !signedIn || (reachedAccount && (unconfirmed || startsOver));
  const confirmsEmail = unconfirmed && !welcomes;
  function firstScreen() {
    if (welcomes) return "/welcome";
    if (confirmsEmail) return "/verify-email";
    if (imports) return "/import";
    return needsPlan ? "/subscribe" : "/";
  }
  return {
    signsIn: !signedIn,
    confirmsEmail,
    ready,
    imports,
    newcomer: needsPlan,
    welcomes,
    welcomesBack: !signedIn && returning,
    reads: ready && !imports && !needsPlan,
    firstScreen: firstScreen(),
  } as const;
}

export type Entry = ReturnType<typeof entry>;
