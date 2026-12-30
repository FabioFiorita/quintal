import { settleCachedQuery, startCachedChange, changeOptions, inNoLine } from "@quintal/api/client";
import type { ChangeName } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey } from "./session.ts";

export function changeNameMutationOptions(account: AccountClient, prefix: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: (input: ChangeName) => account.changeName(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (session, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, sessionKey(prefix), change, session);
    },
  });
}
