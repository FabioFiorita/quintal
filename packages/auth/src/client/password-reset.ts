import { changeOptions, inNoLine, refreshesNothing } from "@quintal/api/client";
import type { RequestPasswordReset, ResetPassword } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function requestPasswordResetMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (input: RequestPasswordReset) => account.requestPasswordReset(input),
  });
}

export function resetPasswordMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (input: ResetPassword) => account.resetPassword(input),
  });
}
