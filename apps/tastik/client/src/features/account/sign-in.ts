import type { Credentials } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function signInMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: Credentials) => client.signIn(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, session);
    },
  });
}

export function useSignIn() {
  return useMutation(signInMutationOptions(useTastikClient()));
}
