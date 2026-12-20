import { changeCachedQuery, restoreCachedQuery } from "@quintal/api/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import { removesItsRow } from "../lists/change-failure.ts";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { receivedInvitationsKey, refreshSharing, sharingChange } from "./keys.ts";

export function declineInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    ...removesItsRow,
    mutationFn: (invitationId: string) => client.declineInvitation(invitationId),
    onMutate: (invitationId, { client: queryClient }) =>
      changeCachedQuery<ReceivedInvitation[]>(queryClient, receivedInvitationsKey, (received) =>
        received.filter(({ id }) => id !== invitationId),
      ),
    onError: (_error, _invitationId, before, { client: queryClient }) =>
      restoreCachedQuery(queryClient, receivedInvitationsKey, before),
    onSettled: (_nothing, _error, _invitationId, _before, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useDeclineInvitation() {
  return useMutation(declineInvitationMutationOptions(useTastikClient()));
}
