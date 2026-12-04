import type { Credentials } from "@quintal/auth/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function signInMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: Credentials) => client.signIn(input),
    onSuccess: async (result, _input, _result, { client: queryClient }) => {
      if ("account" in result) switchAccount(queryClient, result);
    },
  });
}

export function useSignIn() {
  return useMutation(signInMutationOptions(useTastikClient()));
}
