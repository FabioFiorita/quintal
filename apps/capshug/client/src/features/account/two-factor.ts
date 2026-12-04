import {
  confirmTwoFactorMutationOptions as confirmOptions,
  setUpTwoFactorMutationOptions as setUpOptions,
  turnOffTwoFactorMutationOptions as turnOffOptions,
  verifyTwoFactorMutationOptions as verifyOptions,
} from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function verifyTwoFactorMutationOptions(client: CapshugClient) {
  return verifyOptions(client, accountScope);
}

export function useVerifyTwoFactor() {
  return useMutation(verifyTwoFactorMutationOptions(useCapshugClient()));
}

export function setUpTwoFactorMutationOptions(client: CapshugClient) {
  return setUpOptions(client);
}

export function useSetUpTwoFactor() {
  return useMutation(setUpTwoFactorMutationOptions(useCapshugClient()));
}

export function confirmTwoFactorMutationOptions(client: CapshugClient) {
  return confirmOptions(client, accountScope);
}

export function useConfirmTwoFactor() {
  return useMutation(confirmTwoFactorMutationOptions(useCapshugClient()));
}

export function turnOffTwoFactorMutationOptions(client: CapshugClient) {
  return turnOffOptions(client, accountScope);
}

export function useTurnOffTwoFactor() {
  return useMutation(turnOffTwoFactorMutationOptions(useCapshugClient()));
}
