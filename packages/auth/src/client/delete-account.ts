import { changeOptions, inNoLine } from "@quintal/api/client";
import type { AccountClient } from "./account.ts";
import { endSession } from "./session.ts";

export function deleteAccountMutationOptions(account: AccountClient, prefix: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: () => account.deleteAccount(),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      endSession(queryClient, prefix);
    },
  });
}
