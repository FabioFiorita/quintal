import { mutationOptions } from "@tanstack/react-query";
import type { AccountClient } from "./account.ts";

export function resendVerificationMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: () => account.resendVerification(),
  });
}
