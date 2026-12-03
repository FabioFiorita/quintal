import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey } from "./session.ts";

export function signOutMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.signOut(),
    onSettled: async (_nothing, _error, _input, _result, { client: queryClient }) => {
      queryClient.removeQueries({ queryKey: ["tastik"] });
      queryClient.setQueryData(sessionKey, null);
    },
  });
}

export function useSignOut() {
  return useMutation(signOutMutationOptions(useTastikClient()));
}
