import type { SendSignInCode } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export function sendSignInCodeMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: SendSignInCode) => client.sendSignInCode(input),
  });
}

export function useSendSignInCode() {
  return useMutation(sendSignInCodeMutationOptions(useTastikClient()));
}
