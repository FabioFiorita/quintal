import type { Credentials } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { signInWith } from "./session.ts";

export function signUpMutationOptions(account: AccountClient, prefix: string) {
  return signInWith(prefix, (input: Credentials) => account.signUp(input));
}
