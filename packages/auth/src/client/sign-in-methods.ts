import type { TranslateWords } from "@quintal/i18n";
import {
  settleCachedQuery,
  startCachedChange,
  changeOptions,
  inNoLine,
  refreshesNothing,
} from "@quintal/api/client";
import { queryOptions } from "@tanstack/react-query";
import {
  isAppleRelayEmail,
  type IdTokenSignIn,
  type SocialProvider,
  type SocialSignInLink,
} from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";
import type { AccountWords } from "../locales/index.ts";

export const socialMethodWords = {
  apple: {
    name: "signInMethods.apple",
    connect: "signInMethods.connectApple",
    inUse: "signInMethods.inUseApple",
  },
  google: {
    name: "signInMethods.google",
    connect: "signInMethods.connectGoogle",
    inUse: "signInMethods.inUseGoogle",
  },
} as const satisfies Record<SocialProvider, Record<"name" | "connect" | "inUse", string>>;

export function addPasswordWords(t: TranslateWords<AccountWords>, email: string) {
  const hidden = isAppleRelayEmail(email);
  return {
    detail: t(hidden ? "signInMethods.passwordDetailApple" : "signInMethods.passwordDetail", {
      email,
    }),
    sent: t(hidden ? "signInMethods.passwordSentApple" : "signInMethods.passwordSent", { email }),
  };
}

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
  return changeOptions({
    ...inNoLine,
    mutationFn: (input: IdTokenSignIn) => account.addSignInMethod(input),
    onMutate: (_input, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (methods, _input, change, { client: queryClient }) => {
      settleCachedQuery(queryClient, signInMethodsKey(prefix), change, methods);
    },
  });
}

export function addSignInMethodLinkMutationOptions(account: AccountClient) {
  return changeOptions({
    ...inNoLine,
    ...refreshesNothing,
    mutationFn: (input: SocialSignInLink) => account.addSignInMethodLink(input),
  });
}
