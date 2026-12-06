import {
  signInWithIdTokenMutationOptions as idTokenOptions,
  socialSignInLinkMutationOptions as linkOptions,
} from "@quintal/auth/client";
import { useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { accountScope } from "./scope.ts";

export function signInWithIdTokenMutationOptions(client: TastikClient) {
  return idTokenOptions(client, accountScope);
}

export function useSignInWithIdToken() {
  return useMutation(signInWithIdTokenMutationOptions(useTastikClient()));
}

export function socialSignInLinkMutationOptions(client: TastikClient) {
  return linkOptions(client);
}

export function useSocialSignInLink() {
  return useMutation(socialSignInLinkMutationOptions(useTastikClient()));
}
