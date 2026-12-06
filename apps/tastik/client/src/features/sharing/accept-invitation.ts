import { startCachedChange } from "@quintal/api/client";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { settleCachedLists, withListAdded } from "../lists/keys.ts";
import { refreshSharing } from "./keys.ts";

export function acceptInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (invitationId: string) => client.acceptInvitation(invitationId),
    onMutate: (_invitationId, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (list, _invitationId, started, { client: queryClient }) =>
      settleCachedLists(queryClient, started, withListAdded(list)),
    onSettled: (_list, _error, _invitationId, _started, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useAcceptInvitation() {
  return useMutation(acceptInvitationMutationOptions(useTastikClient()));
}
