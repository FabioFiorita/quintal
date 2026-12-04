import { resendVerificationMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function resendVerificationMutationOptions(client: TastikClient) {
  return options(client);
}

export function useResendVerification() {
  return useMutation(resendVerificationMutationOptions(useTastikClient()));
}
