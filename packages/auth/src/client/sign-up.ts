import { mutationOptions } from "@tanstack/react-query";
import type { Credentials } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { switchAccount, type AccountScope } from "./session.ts";

export function signUpMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: Credentials) => account.signUp(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, scope, session);
    },
  });
}
