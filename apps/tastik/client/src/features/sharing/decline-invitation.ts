import { removesRows, inNoLine } from "@quintal/api/client";
import type { ReceivedInvitation } from "@tastik/contracts";
import { removesItsRow } from "../lists/change-failure.ts";
import type { TastikClient } from "../../client.ts";
import { tastik } from "../../product.ts";
import { receivedInvitationsKey, reloadSharing, sharingChange } from "./keys.ts";

export function declineInvitationMutationOptions(client: TastikClient) {
  return removesRows({
    key: receivedInvitationsKey,
    change: { mutationKey: sharingChange.mutationKey, ...inNoLine, ...removesItsRow },
    send: (invitationId: string) => client.declineInvitation(invitationId),
    stays: ({ id }: ReceivedInvitation, invitationId) => id !== invitationId,
    reload: reloadSharing,
  });
}

export const useDeclineInvitation = tastik.change(declineInvitationMutationOptions);
