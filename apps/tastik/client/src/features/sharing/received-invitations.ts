import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { receivedInvitationsKey } from "./keys.ts";

export function receivedInvitationsQueryOptions(client: TastikClient) {
  return queryOptions({
    queryKey: receivedInvitationsKey,
    queryFn: () => client.receivedInvitations(),
  });
}

export function useReceivedInvitations() {
  return useQuery(receivedInvitationsQueryOptions(useTastikClient()));
}
