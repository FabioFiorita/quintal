import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { switchAccount } from "./session.ts";

export function deleteAccountMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: () => client.deleteAccount(),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, null);
    },
  });
}

export function useDeleteAccount() {
  return useMutation(deleteAccountMutationOptions(useTastikClient()));
}
