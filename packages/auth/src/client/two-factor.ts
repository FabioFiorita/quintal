import { mutationOptions } from "@tanstack/react-query";
import type { PasswordCheck, TwoFactorCode } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey, switchAccount, type AccountScope } from "./session.ts";

export function verifyTwoFactorMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => account.verifyTwoFactor(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, scope, session);
    },
  });
}

export function setUpTwoFactorMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => account.setUpTwoFactor(input),
  });
}

export function confirmTwoFactorMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => account.confirmTwoFactor(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      queryClient.setQueryData(sessionKey(scope.prefix), session);
    },
  });
}

export function turnOffTwoFactorMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => account.turnOffTwoFactor(input),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: sessionKey(scope.prefix) });
    },
  });
}
