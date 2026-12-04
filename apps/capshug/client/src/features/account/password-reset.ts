import {
  requestPasswordResetMutationOptions as requestOptions,
  resetPasswordMutationOptions as resetOptions,
} from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function requestPasswordResetMutationOptions(client: CapshugClient) {
  return requestOptions(client);
}

export function useRequestPasswordReset() {
  return useMutation(requestPasswordResetMutationOptions(useCapshugClient()));
}

export function resetPasswordMutationOptions(client: CapshugClient) {
  return resetOptions(client);
}

export function useResetPassword() {
  return useMutation(resetPasswordMutationOptions(useCapshugClient()));
}
