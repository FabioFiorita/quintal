import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import type { Invitation, Invite } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { pendingInvitationsKey, refreshSharing, sharingChange } from "./keys.ts";

export interface InviteVariables {
  readonly listId: string;
  readonly invite: Invite;
}

export function inviteMutationOptions(client: TastikClient) {
  return mutationOptions({
    ...sharingChange,
    mutationFn: ({ listId, invite }: InviteVariables) => client.invite(listId, invite),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (sent, { listId }, started, { client: queryClient }) => {
      const key = pendingInvitationsKey(listId);
      const pending = queryClient.getQueryData<Invitation[]>(key);
      if (pending) {
        settleCachedQuery(queryClient, key, started, [
          ...pending.filter(({ id }) => id !== sent.id),
          sent,
        ]);
      }
    },
    onSettled: (_invitation, _error, _variables, _started, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useInvite() {
  return useMutation(inviteMutationOptions(useTastikClient()));
}
