import type { SignIn } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey } from "./session.ts";

export function signInMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: SignIn) => client.signIn(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      queryClient.removeQueries({ queryKey: ["tastik"] });
      queryClient.setQueryData(sessionKey, session);
    },
  });
}

export function useSignIn() {
  return useMutation(signInMutationOptions(useTastikClient()));
}
