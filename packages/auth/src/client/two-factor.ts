import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import type { PasswordCheck, TwoFactorCode } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey, switchAccount } from "./session.ts";

export function verifyTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => account.verifyTwoFactor(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, prefix, session);
    },
  });
}

export function setUpTwoFactorMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => account.setUpTwoFactor(input),
  });
}

export function confirmTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => account.confirmTwoFactor(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (session, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, sessionKey(prefix), change, session);
    },
  });
}

export function turnOffTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => account.turnOffTwoFactor(input),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: sessionKey(prefix) });
    },
  });
}
