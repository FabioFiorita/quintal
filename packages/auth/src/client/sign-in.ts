import { mutationOptions } from "@tanstack/react-query";
import type { Credentials } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { switchAccount } from "./session.ts";

export function signInMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: Credentials) => account.signIn(input),
    onSuccess: async (result, _input, _result, { client: queryClient }) => {
      if ("account" in result) switchAccount(queryClient, prefix, result);
    },
  });
}
