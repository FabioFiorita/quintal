export interface SignedInDependencies {
  accountId: (request: Request) => Promise<string | null>;
  allowChange: (accountId: string) => Promise<boolean>;
}

export type AccountRefusal = "not_signed_in" | "too_many_changes";

export async function signedInAccount(
  { accountId, allowChange }: SignedInDependencies,
  request: Request,
  refuse: (code: AccountRefusal) => Error,
): Promise<string> {
  const signedIn = await accountId(request);
  if (!signedIn) throw refuse("not_signed_in");
  if (request.method !== "GET" && !(await allowChange(signedIn))) {
    throw refuse("too_many_changes");
  }
  return signedIn;
}
