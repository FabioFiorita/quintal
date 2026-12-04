import type { Invite } from "@tastik/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { TastikClient } from "../../client.ts";
import { useTastikClient } from "../../provider.ts";
import { refreshSharing } from "./keys.ts";

export interface InviteVariables {
  readonly listId: string;
  readonly invite: Invite;
}

export function inviteMutationOptions(client: TastikClient) {
  return mutationOptions({
    mutationFn: ({ listId, invite }: InviteVariables) => client.invite(listId, invite),
    onSettled: (_invitation, _error, _variables, _result, { client: queryClient }) =>
      refreshSharing(queryClient),
  });
}

export function useInvite() {
  return useMutation(inviteMutationOptions(useTastikClient()));
}
