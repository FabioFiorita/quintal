import { removesItsRow } from "../lists/change-failure.ts";
import { mutationOptions } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { keepCachedPeople, refreshSharing, restoreCachedPeople, sharingChange } from "./keys.ts";

export interface CancelInvitationVariables {
  readonly listId: string;
  readonly invitationId: string;
}

export function cancelInvitationMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    ...removesItsRow,
    mutationFn: ({ listId, invitationId }: CancelInvitationVariables) =>
      client.cancelInvitation(listId, invitationId),
    onMutate: ({ listId, invitationId }, { client: queryClient }) =>
      keepCachedPeople(queryClient, listId, { invitation: ({ id }) => id !== invitationId }),
    onError: (_error, { listId }, before, { client: queryClient }) =>
      restoreCachedPeople(queryClient, listId, before),
    onSettled: (_nothing, _error, _variables, _before, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export const useCancelInvitation = tastik.change(cancelInvitationMutationOptions);
