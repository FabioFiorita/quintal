import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { RequestPasswordReset, ResetPassword } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function requestPasswordResetMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: RequestPasswordReset) => account.requestPasswordReset(input),
  });
}

export function resetPasswordMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: ResetPassword) => account.resetPassword(input),
  });
}

export function passwordResetHooks(useAccount: () => AccountClient) {
  return {
    useRequestPasswordReset: () => useMutation(requestPasswordResetMutationOptions(useAccount())),
    useResetPassword: () => useMutation(resetPasswordMutationOptions(useAccount())),
  };
}
