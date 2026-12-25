import { forgetAccountChanges } from "@quintal/api/client";
import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Session, SignInResult } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function sessionKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "session"] as const;
}

function forgetAccountData(queryClient: QueryClient, prefix: string) {
  forgetAccountChanges(queryClient);
  const [, session] = sessionKey(prefix);
  queryClient.removeQueries({
    queryKey: [prefix],
    predicate: ({ queryKey }) => queryKey[1] !== session,
  });
}

function switchAccount(queryClient: QueryClient, prefix: string, session: Session | null) {
  queryClient.setQueryData(sessionKey(prefix), session);
  forgetAccountData(queryClient, prefix);
}

export function signInWith<Input, Result extends SignInResult>(
  prefix: string,
  mutationFn: (input: Input) => Promise<Result>,
) {
  return mutationOptions({
    mutationFn,
    onSuccess: async (result, _input, _result, { client: queryClient }) => {
      if ("account" in result) switchAccount(queryClient, prefix, result);
    },
  });
}

export function endSession(queryClient: QueryClient, prefix: string) {
  switchAccount(queryClient, prefix, null);
}

export function sessionQueryOptions<Prefix extends string>(
  account: Pick<AccountClient, "session">,
  prefix: Prefix,
) {
  const key = sessionKey(prefix);
  return queryOptions({
    queryKey: key,
    queryFn: async ({ signal, client: queryClient }) => {
      const session = await account.session(signal);
      const known = queryClient.getQueryData<Session | null>(key);
      if (known !== undefined && known?.account.id !== session?.account.id) {
        forgetAccountData(queryClient, prefix);
      }
      return session;
    },
  });
}

export function checkSession(
  queryClient: QueryClient,
  account: Pick<AccountClient, "session">,
  prefix: string,
) {
  return queryClient.query({
    ...sessionQueryOptions(account, prefix),
    staleTime: 0,
    retry: false,
  });
}
