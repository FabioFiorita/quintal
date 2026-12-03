import type { Session } from "@tastik/contracts";
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";

export const sessionKey = ["tastik", "session"] as const;

export function sessionQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: sessionKey,
    queryFn: ({ signal }) => client.session(signal),
  });
}

export function useSession() {
  return useQuery(sessionQueryOptions(useTastikClient()));
}

export function switchAccount(queryClient: QueryClient, session: Session | null) {
  queryClient.setQueryData(sessionKey, session);
  queryClient.removeQueries({
    queryKey: ["tastik"],
    predicate: ({ queryKey }) => queryKey[1] !== sessionKey[1],
  });
}
