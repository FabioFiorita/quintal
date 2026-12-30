import { forgetAccountChanges, changeOptions, inNoLine } from "@quintal/api/client";
import { queryOptions, type QueryClient, type QueryFilters } from "@tanstack/react-query";
import type { Session, SignInResult } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export function sessionKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "session"] as const;
}

function accountData(prefix: string): QueryFilters {
  const [, session] = sessionKey(prefix);
  return { queryKey: [prefix], predicate: ({ queryKey }) => queryKey[1] !== session };
}

function forgetAccountData(queryClient: QueryClient, prefix: string) {
  forgetAccountChanges(queryClient);
  queryClient.removeQueries(accountData(prefix));
}

function startSession(queryClient: QueryClient, prefix: string, session: Session) {
  queryClient.setQueryData(sessionKey(prefix), session);
  forgetAccountChanges(queryClient);
  const data = accountData(prefix);
  queryClient.removeQueries({ ...data, type: "inactive" });
  void queryClient.resetQueries({ ...data, type: "active" });
}

export function signInWith<Input, Result extends SignInResult>(
  prefix: string,
  mutationFn: (input: Input) => Promise<Result>,
) {
  return changeOptions({
    ...inNoLine,
    mutationFn,
    onSuccess: async (result, _input, _result, { client: queryClient }) => {
      if ("account" in result) startSession(queryClient, prefix, result);
    },
  });
}

export function endSession(queryClient: QueryClient, prefix: string) {
  queryClient.setQueryData(sessionKey(prefix), null);
  forgetAccountData(queryClient, prefix);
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
