import { mutationOptions } from "@tanstack/react-query";
import type { AccountClient } from "./account.ts";
import { endSession, type AccountScope } from "./session.ts";

export function signOutMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: () => account.signOut(),
    onSettled: async (_nothing, _error, _input, _result, { client: queryClient }) => {
      endSession(queryClient, scope);
    },
  });
}
