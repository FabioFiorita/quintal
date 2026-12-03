import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function signOutMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.signOut(),
    onSettled: async (_nothing, _error, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, null);
    },
  });
}

export function useSignOut() {
  return useMutation(signOutMutationOptions(useTastikClient()));
}
