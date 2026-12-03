import { queryOptions, useQuery } from "@tanstack/react-query";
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
