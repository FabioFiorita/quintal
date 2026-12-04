import type { RequestPasswordReset, ResetPassword } from "@quintal/auth/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function requestPasswordResetMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: RequestPasswordReset) => client.requestPasswordReset(input),
  });
}

export function useRequestPasswordReset() {
  return useMutation(requestPasswordResetMutationOptions(useTastikClient()));
}

export function resetPasswordMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: ResetPassword) => client.resetPassword(input),
  });
}

export function useResetPassword() {
  return useMutation(resetPasswordMutationOptions(useTastikClient()));
}
