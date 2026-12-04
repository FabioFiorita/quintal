import { mutationOptions } from "@tanstack/react-query";
import type { Credentials } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { switchAccount, type AccountScope } from "./session.ts";

export function signInMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: Credentials) => account.signIn(input),
    onSuccess: async (result, _input, _result, { client: queryClient }) => {
      if ("account" in result) switchAccount(queryClient, scope, result);
    },
  });
}
