import { mutationOptions } from "@tanstack/react-query";
import type { IdTokenSignIn } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { switchAccount, type AccountScope } from "./session.ts";

export function signInWithIdTokenMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: IdTokenSignIn) => account.signInWithIdToken(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, scope, session);
    },
  });
}
