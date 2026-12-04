import { signUpMutationOptions as options } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function signUpMutationOptions(client: CapshugClient) {
  return options(client, accountScope);
}

export function useSignUp() {
  return useMutation(signUpMutationOptions(useCapshugClient()));
}
