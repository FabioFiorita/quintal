import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export function declineInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (invitationId: string) => client.declineInvitation(invitationId),
    onSettled: (_nothing, _error, _invitationId, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useDeclineInvitation() {
  return useMutation(declineInvitationMutationOptions(useTastikClient()));
}
