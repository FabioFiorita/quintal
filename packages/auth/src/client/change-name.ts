import { mutationOptions } from "@tanstack/react-query";
import type { ChangeName } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey, type AccountScope } from "./session.ts";

export function changeNameMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: ChangeName) => account.changeName(input),
    onSuccess: (session, _input, _result, { client: queryClient }) => {
      queryClient.setQueryData(sessionKey(scope.prefix), session);
    },
  });
}
