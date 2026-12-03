import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function resendVerificationMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.resendVerification(),
  });
}

export function useResendVerification() {
  return useMutation(resendVerificationMutationOptions(useTastikClient()));
}
