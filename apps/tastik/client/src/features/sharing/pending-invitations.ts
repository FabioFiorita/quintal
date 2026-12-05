import { queryOptions, useQuery } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { useSubscription } from "../subscription/subscription.ts";
import { pendingInvitationsKey } from "./keys.ts";

export function pendingInvitationsQueryOptions(client: TastikClient, listId: string) {
  return queryOptions({
    queryKey: pendingInvitationsKey(listId),
    queryFn: () => client.pendingInvitations(listId),
  });
}

export function usePendingInvitations(listId: string) {
  const subscribed = useSubscription().data?.active === true;
  return useQuery({
    ...pendingInvitationsQueryOptions(useTastikClient(), listId),
    enabled: subscribed,
  });
}
