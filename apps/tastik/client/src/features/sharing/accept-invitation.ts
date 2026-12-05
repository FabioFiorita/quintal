import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export function acceptInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: (invitationId: string) => client.acceptInvitation(invitationId),
    onSettled: (_list, _error, _invitationId, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useAcceptInvitation() {
  return useMutation(acceptInvitationMutationOptions(useTastikClient()));
}
