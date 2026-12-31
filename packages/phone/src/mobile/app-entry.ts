export interface AppEntry {
  readonly signsIn: boolean;
  readonly confirmsEmail: boolean;
  readonly ready: boolean;
  readonly reads: boolean;
  readonly firstScreen: string;
}

export function appEntry(account: { readonly emailVerified: boolean } | undefined): AppEntry {
  const ready = account?.emailVerified === true;
  const confirmsEmail = account !== undefined && !ready;
  return {
    signsIn: account === undefined,
    confirmsEmail,
    ready,
    reads: ready,
    firstScreen: ready ? "/" : confirmsEmail ? "/verify-email" : "/sign-in",
  };
}
