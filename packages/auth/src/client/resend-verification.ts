import { changeOptions, inNoLine, refreshesNothing } from "@quintal/api/client";
import type { AccountClient } from "./account.ts";

export function resendVerificationMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: () => account.resendVerification(),
  });
}
