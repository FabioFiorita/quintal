import type { Session } from "@quintal/auth/contracts";
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { itemChange } from "../lists/keys.ts";
import { forgetStoredCopy } from "../offline/stored-copy.ts";

export const sessionKey = ["tastik", "session"] as const;

export function sessionQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: sessionKey,
    queryFn: async ({ signal, client: queryClient }) => {
      const session = await client.session(signal);
      const known = queryClient.getQueryData<Session | null>(sessionKey);
      if (known !== undefined && known?.account.id !== session?.account.id) {
        forgetAccountData(queryClient);
      }
      return session;
    },
  });
}

export function useSession() {
  return useQuery(sessionQueryOptions(useTastikClient()));
}

function forgetAccountData(queryClient: QueryClient) {
  forgetStoredCopy(queryClient);
  queryClient.removeQueries({
    queryKey: ["tastik"],
    predicate: ({ queryKey }) => queryKey[1] !== sessionKey[1],
  });
  const mutations = queryClient.getMutationCache();
  for (const mutation of mutations.findAll({ mutationKey: itemChange.mutationKey })) {
    mutations.remove(mutation);
  }
}

export function switchAccount(queryClient: QueryClient, session: Session | null) {
  queryClient.setQueryData(sessionKey, session);
  forgetAccountData(queryClient);
}
