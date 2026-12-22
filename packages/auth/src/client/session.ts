import { endCachedChanges, type OfflineAccount } from "@quintal/api/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { sessionSchema, type Session } from "../contracts/schemas.ts";
import type { AccountClient } from "./account.ts";

export interface AccountScope<Prefix extends string = string> {
  readonly prefix: Prefix;
  readonly onAccountChange?: (queryClient: QueryClient) => void;
}

export function sessionKey<Prefix extends string>(prefix: Prefix) {
  return [prefix, "session"] as const;
}

function forgetAccountData(queryClient: QueryClient, scope: AccountScope) {
  endCachedChanges(queryClient);
  scope.onAccountChange?.(queryClient);
  const [, session] = sessionKey(scope.prefix);
  queryClient.removeQueries({
    queryKey: [scope.prefix],
    predicate: ({ queryKey }) => queryKey[1] !== session,
  });
}

export function switchAccount(
  queryClient: QueryClient,
  scope: AccountScope,
  session: Session | null,
) {
  queryClient.setQueryData(sessionKey(scope.prefix), session);
  forgetAccountData(queryClient, scope);
}

export function endSession(queryClient: QueryClient, scope: AccountScope) {
  switchAccount(queryClient, scope, null);
}

export function sessionQueryOptions<Prefix extends string>(
  account: Pick<AccountClient, "session">,
  scope: AccountScope<Prefix>,
) {
  const key = sessionKey(scope.prefix);
  return queryOptions({
    queryKey: key,
    queryFn: async ({ signal, client: queryClient }) => {
      const session = await account.session(signal);
      const known = queryClient.getQueryData<Session | null>(key);
      if (known !== undefined && known?.account.id !== session?.account.id) {
        forgetAccountData(queryClient, scope);
      }
      return session;
    },
  });
}

export function offlineAccount(scope: AccountScope): OfflineAccount {
  return {
    sessionKey: sessionKey(scope.prefix),
    sessionSchema: sessionSchema.nullable(),
    endSession: (queryClient) => endSession(queryClient, scope),
  };
}

export function sessionCheck(account: Pick<AccountClient, "session">, scope: AccountScope) {
  return (queryClient: QueryClient) =>
    queryClient.fetchQuery({ ...sessionQueryOptions(account, scope), staleTime: 0, retry: false });
}
