import {
  confirmTwoFactorMutationOptions as confirmOptions,
  setUpTwoFactorMutationOptions as setUpOptions,
  turnOffTwoFactorMutationOptions as turnOffOptions,
  verifyTwoFactorMutationOptions as verifyOptions,
} from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function verifyTwoFactorMutationOptions(client: TastikClient) {
  return verifyOptions(client, accountScope);
}

export function useVerifyTwoFactor() {
  return useMutation(verifyTwoFactorMutationOptions(useTastikClient()));
}

export function setUpTwoFactorMutationOptions(client: TastikClient) {
  return setUpOptions(client);
}

export function useSetUpTwoFactor() {
  return useMutation(setUpTwoFactorMutationOptions(useTastikClient()));
}

export function confirmTwoFactorMutationOptions(client: TastikClient) {
  return confirmOptions(client, accountScope);
}

export function useConfirmTwoFactor() {
  return useMutation(confirmTwoFactorMutationOptions(useTastikClient()));
}

export function turnOffTwoFactorMutationOptions(client: TastikClient) {
  return turnOffOptions(client, accountScope);
}

export function useTurnOffTwoFactor() {
  return useMutation(turnOffTwoFactorMutationOptions(useTastikClient()));
}
