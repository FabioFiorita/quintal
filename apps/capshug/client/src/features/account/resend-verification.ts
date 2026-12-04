import { resendVerificationMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function resendVerificationMutationOptions(client: CapshugClient) {
  return options(client);
}

export function useResendVerification() {
  return useMutation(resendVerificationMutationOptions(useCapshugClient()));
}
