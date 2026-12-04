import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import type { ChangeName } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey, type AccountScope } from "./session.ts";

export function changeNameMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: ChangeName) => account.changeName(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (session, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, sessionKey(scope.prefix), change, session);
    },
  });
}
