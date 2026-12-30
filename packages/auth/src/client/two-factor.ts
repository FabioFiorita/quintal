import {
  settleCachedQuery,
  startCachedChange,
  changeOptions,
  inNoLine,
  refreshesNothing,
} from "@quintal/api/client";
import type { PasswordCheck, TwoFactorCode } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import { sessionKey, signInWith } from "./session.ts";

export function authenticatorKey(link: string) {
  return decodeURIComponent(/[?&]secret=([^&]+)/.exec(link)?.[1] ?? "");
}

export function verifyTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return signInWith(prefix, (input: TwoFactorCode) => account.verifyTwoFactor(input));
}

export function setUpTwoFactorMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (input: PasswordCheck) => account.setUpTwoFactor(input),
  });
}

export function confirmTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: (input: TwoFactorCode) => account.confirmTwoFactor(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (session, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, sessionKey(prefix), change, session);
    },
  });
}

export function turnOffTwoFactorMutationOptions(account: AccountClient, prefix: string) {
  return changeOptions({
    ...inNoLine,
    mutationFn: (input: PasswordCheck) => account.turnOffTwoFactor(input),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: sessionKey(prefix) });
    },
  });
}
