import { signInWithIdTokenMutationOptions as idTokenOptions } from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function signInWithIdTokenMutationOptions(client: CapshugClient) {
  return idTokenOptions(client, accountScope);
}

export function useSignInWithIdToken() {
  return useMutation(signInWithIdTokenMutationOptions(useCapshugClient()));
}
