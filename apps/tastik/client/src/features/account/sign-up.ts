import type { Credentials } from "@quintal/auth/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function signUpMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: Credentials) => client.signUp(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, session);
    },
  });
}

export function useSignUp() {
  return useMutation(signUpMutationOptions(useTastikClient()));
}
