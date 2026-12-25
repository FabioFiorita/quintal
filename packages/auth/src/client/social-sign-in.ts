import { mutationOptions } from "@tanstack/react-query";
import type { IdTokenSignIn, SocialSignInLink } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { switchAccount } from "./session.ts";

export function signInWithIdTokenMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: IdTokenSignIn) => account.signInWithIdToken(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, prefix, session);
    },
  });
}

export function socialSignInLinkMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: SocialSignInLink) => account.socialSignInLink(input),
  });
}
