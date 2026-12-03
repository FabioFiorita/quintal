import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function signOutEverywhereMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.signOutEverywhere(),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, null);
    },
  });
}

export function useSignOutEverywhere() {
  return useMutation(signOutEverywhereMutationOptions(useTastikClient()));
}
