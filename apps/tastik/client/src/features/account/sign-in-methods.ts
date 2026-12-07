import {
  addSignInMethodLinkMutationOptions as linkOptions,
  addSignInMethodMutationOptions as addOptions,
  signInMethodsQueryOptions as methodsOptions,
} from "@quintal/auth/client";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function signInMethodsQueryOptions(client: TastikClient) {
  return methodsOptions(client, accountScope);
}

export function useSignInMethods() {
  return useQuery(signInMethodsQueryOptions(useTastikClient()));
}

export function addSignInMethodMutationOptions(client: TastikClient) {
  return addOptions(client, accountScope);
}

export function useAddSignInMethod() {
  return useMutation(addSignInMethodMutationOptions(useTastikClient()));
}

export function addSignInMethodLinkMutationOptions(client: TastikClient) {
  return linkOptions(client);
}

export function useAddSignInMethodLink() {
  return useMutation(addSignInMethodLinkMutationOptions(useTastikClient()));
}
