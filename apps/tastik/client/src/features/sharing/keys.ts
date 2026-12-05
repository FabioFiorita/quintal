import type { QueryClient } from "@tanstack/react-query";
import { listKey, refreshLists } from "../lists/keys.ts";

export const receivedInvitationsKey = ["tastik", "invitations"] as const;

export function pendingInvitationsKey(listId: string) {
  return [...listKey(listId), "invitations"] as const;
}

export function refreshSharing(queryClient: QueryClient) {
  return Promise.all([
    refreshLists(queryClient),
    queryClient.invalidateQueries({ queryKey: receivedInvitationsKey }),
  ]);
}

export async function forgetList(queryClient: QueryClient, listId: string) {
  queryClient.removeQueries({ queryKey: listKey(listId) });
  await refreshLists(queryClient);
}
