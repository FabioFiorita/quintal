import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { settleCachedLists, withListAdded } from "../lists/keys.ts";
import { receivedInvitationsKey, refreshSharing, sharingChange } from "./keys.ts";

export function acceptInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    mutationFn: (invitationId: string) => client.acceptInvitation(invitationId),
    onMutate: (_invitationId, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (list, invitationId, started, { client: queryClient }) => {
      settleCachedLists(queryClient, started, withListAdded(list));
      const received = queryClient.getQueryData<ReceivedInvitation[]>(receivedInvitationsKey);
      if (received) {
        settleCachedQuery(
          queryClient,
          receivedInvitationsKey,
          started,
          received.filter(({ id }) => id !== invitationId),
        );
      }
    },
    onSettled: (_list, _error, _invitationId, _started, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useAcceptInvitation() {
  return useMutation(acceptInvitationMutationOptions(useTastikClient()));
}
