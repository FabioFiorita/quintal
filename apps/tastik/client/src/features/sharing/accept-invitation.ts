import { settleCachedQuery, startCachedChange, changeOptions } from "@quintal/api/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { settleCachedLists, withListAdded } from "../lists/keys.ts";
import { receivedInvitationsKey, sharingChange } from "./keys.ts";

function acceptInvitationMutationOptions(client: TastikClient) {
  return changeOptions({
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
  });
}

export const useAcceptInvitation = tastik.change(acceptInvitationMutationOptions);
