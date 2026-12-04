import {
  requestPasswordResetMutationOptions as requestOptions,
  resetPasswordMutationOptions as resetOptions,
} from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function requestPasswordResetMutationOptions(client: TastikClient) {
  return requestOptions(client);
}

export function useRequestPasswordReset() {
  return useMutation(requestPasswordResetMutationOptions(useTastikClient()));
}

export function resetPasswordMutationOptions(client: TastikClient) {
  return resetOptions(client);
}

export function useResetPassword() {
  return useMutation(resetPasswordMutationOptions(useTastikClient()));
}
