import type { Credentials } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { signInWith } from "./session.ts";

export function signInMutationOptions(account: AccountClient, prefix: string) {
  return signInWith(prefix, (input: Credentials) => account.signIn(input));
}
