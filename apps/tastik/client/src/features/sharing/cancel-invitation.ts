import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export interface CancelInvitationVariables {
  readonly listId: string;
  readonly invitationId: string;
}

export function cancelInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ listId, invitationId }: CancelInvitationVariables) =>
      client.cancelInvitation(listId, invitationId),
    onSettled: (_nothing, _error, _variables, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useCancelInvitation() {
  return useMutation(cancelInvitationMutationOptions(useTastikClient()));
}
