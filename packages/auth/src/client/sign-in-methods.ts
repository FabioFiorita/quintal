import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import type { IdTokenSignIn, SocialSignInLink } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import type { AccountScope } from "./session.ts";

export function signInMethodsKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "sign-in-methods"] as const;
}

export function signInMethodsQueryOptions(
  account: Pick<AccountClient, "signInMethods">,
  scope: AccountScope,
) {
  return queryOptions({
    queryKey: signInMethodsKey(scope.prefix),
    queryFn: () => account.signInMethods(),
  });
}

export function addSignInMethodMutationOptions(account: AccountClient, scope: AccountScope) {
  return mutationOptions({
    mutationFn: (input: IdTokenSignIn) => account.addSignInMethod(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (methods, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, signInMethodsKey(scope.prefix), change, methods);
    },
  });
}

export function addSignInMethodLinkMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: SocialSignInLink) => account.addSignInMethodLink(input),
  });
}

export function signInMethodsHooks(useAccount: () => AccountClient, scope: AccountScope) {
  return {
    useSignInMethods: () => useQuery(signInMethodsQueryOptions(useAccount(), scope)),
    useAddSignInMethod: () => useMutation(addSignInMethodMutationOptions(useAccount(), scope)),
    useAddSignInMethodLink: () => useMutation(addSignInMethodLinkMutationOptions(useAccount())),
  };
}
