import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { IdTokenSignIn, SocialSignInLink } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

function signInMethodsKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "sign-in-methods"] as const;
}

export function signInMethodsQueryOptions(
  account: Pick<AccountClient, "signInMethods">,
  prefix: string,
) {
  return queryOptions({
    queryKey: signInMethodsKey(prefix),
    queryFn: () => account.signInMethods(),
  });
}

export function addSignInMethodMutationOptions(account: AccountClient, prefix: string) {
  return mutationOptions({
    mutationFn: (input: IdTokenSignIn) => account.addSignInMethod(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (methods, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, signInMethodsKey(prefix), change, methods);
    },
  });
}

export function addSignInMethodLinkMutationOptions(account: AccountClient) {
  return mutationOptions({
    mutationFn: (input: SocialSignInLink) => account.addSignInMethodLink(input),
  });
}
