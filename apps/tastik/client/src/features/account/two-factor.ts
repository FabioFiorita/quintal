import type { PasswordCheck, TwoFactorCode } from "@quintal/auth/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { sessionKey, switchAccount } from "./session.ts";

export function verifyTwoFactorMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => client.verifyTwoFactor(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      switchAccount(queryClient, session);
    },
  });
}

export function useVerifyTwoFactor() {
  return useMutation(verifyTwoFactorMutationOptions(useTastikClient()));
}

export function setUpTwoFactorMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => client.setUpTwoFactor(input),
  });
}

export function useSetUpTwoFactor() {
  return useMutation(setUpTwoFactorMutationOptions(useTastikClient()));
}

export function confirmTwoFactorMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: TwoFactorCode) => client.confirmTwoFactor(input),
    onSuccess: async (session, _input, _result, { client: queryClient }) => {
      queryClient.setQueryData(sessionKey, session);
    },
  });
}

export function useConfirmTwoFactor() {
  return useMutation(confirmTwoFactorMutationOptions(useTastikClient()));
}

export function turnOffTwoFactorMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (input: PasswordCheck) => client.turnOffTwoFactor(input),
    onSuccess: async (_nothing, _input, _result, { client: queryClient }) => {
      await queryClient.invalidateQueries({ queryKey: sessionKey });
    },
  });
}

export function useTurnOffTwoFactor() {
  return useMutation(turnOffTwoFactorMutationOptions(useTastikClient()));
}
