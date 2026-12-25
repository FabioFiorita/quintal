import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import type { Invitation, Invite } from "@tastik/contracts";
import { mutationOptions } from "@tanstack/react-query";
import { useState } from "react";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { pendingInvitationsKey, sharingChange } from "./keys.ts";
import { usePendingInvitations } from "./pending-invitations.ts";

interface InviteVariables {
  readonly listId: string;
  readonly invite: Invite;
}

function inviteMutationOptions(client: TastikClient) {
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
  });
}

const useInvite = tastik.change(inviteMutationOptions);

export function useInviting(listId: string) {
  const account = tastik.useSession().data?.account;
  const invitation = useInvite();
  const [invited, setInvited] = useState<Invitation>();
  const pending = usePendingInvitations(listId).data;
  const waiting = pending?.some(({ id }) => id === invited?.id) !== false;

  function startOver() {
    setInvited(undefined);
    invitation.reset();
  }

  function send(invite: Invite, onSent: () => void) {
    startOver();
    invitation.mutate(
      { listId, invite },
      {
        onSuccess: (sent) => {
          setInvited(sent);
          onSent();
        },
      },
    );
  }

  return {
    unverified: account?.emailVerified === false,
    unnamed: account?.name === "",
    invited: waiting ? invited?.email : undefined,
    startOver,
    send,
    sending: invitation.isPending,
    error: invitation.error,
  };
}
