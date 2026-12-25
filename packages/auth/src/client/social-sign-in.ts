import { mutationOptions } from "@tanstack/react-query";
import type { IdTokenSignIn, SocialSignInLink } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { signInWith } from "./session.ts";

export function signInWithIdTokenMutationOptions(account: AccountClient, prefix: string) {
  return signInWith(prefix, (input: IdTokenSignIn) => account.signInWithIdToken(input));
}

export function socialSignInLinkMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: SocialSignInLink) => account.socialSignInLink(input),
  });
}
