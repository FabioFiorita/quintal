import {
  addSignInMethodMutationOptions as addOptions,
  signInMethodsQueryOptions as methodsOptions,
} from "@quintal/auth/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function signInMethodsQueryOptions(client: CapshugClient) {
  return methodsOptions(client, accountScope);
}

export function useSignInMethods() {
  return useQuery(signInMethodsQueryOptions(useCapshugClient()));
}

export function addSignInMethodMutationOptions(client: CapshugClient) {
  return addOptions(client, accountScope);
}

export function useAddSignInMethod() {
  return useMutation(addSignInMethodMutationOptions(useCapshugClient()));
}
