import {
  invitationSchema,
  invitationsSchema,
  inviteSchema,
  listSchema,
  receivedInvitationsSchema,
} from "@tastik/contracts";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  invite,
  leaveList,
  pendingInvitations,
  receivedInvitations,
  removeCollaborator,
  stopSharing,
  type ListsContext,
  type SharingContext,
} from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { checked, parse } from "../../lists/adapters/local-answers.ts";
import type { Operation } from "../../lists/adapters/local-session.ts";
import { localSharingStore } from "../../lists/adapters/local-sharing-store.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";

export function localSharing({
  world,
  subscription,
  answer,
  requireOwnerPlan,
}: LocalSession): Pick<
  TastikClient,
  | "receivedInvitations"
  | "acceptInvitation"
  | "declineInvitation"
  | "invite"
  | "pendingInvitations"
  | "cancelInvitation"
  | "removeCollaborator"
  | "leaveList"
  | "stopSharing"
> {
  const sharing = localSharingStore(world);

  function sharingContext(context: ListsContext): SharingContext {
    return {
      ...context,
      sharing,
      requireOwnerSubscription: async (ownerId) => requireOwnerPlan(context, ownerId),
      locale: "en",
      sendInvitation: async () => {},
      rooms: world.rooms,
    };
  }

  function change<Result>(
    operation: Operation,
    listId: string,
    work: (context: SharingContext) => Promise<Result>,
  ) {
    return answer(operation, async (context) => {
      const result = await work(sharingContext(context));
      world.rooms.changed(listId);
      return result;
    });
  }

  return {
    receivedInvitations: (signal) =>
      answer(
        "receivedInvitations",
        async (context) =>
          checked(receivedInvitationsSchema, await receivedInvitations(sharingContext(context))),
        signal,
      ),
    acceptInvitation: (invitationId) =>
      answer("acceptInvitation", async (context) =>
        checked(listSchema, await acceptInvitation(sharingContext(context), invitationId)),
      ),
    declineInvitation: (invitationId) =>
      answer("declineInvitation", (context) =>
        declineInvitation(sharingContext(context), invitationId),
      ),
    async invite(listId, input) {
      const invited = parse(inviteSchema, input);
      return change("invite", listId, async (context) => {
        subscription.requireSubscription();
        return checked(invitationSchema, await invite(context, listId, invited));
      });
    },
    pendingInvitations: (listId, signal) =>
      answer(
        "pendingInvitations",
        async (context) =>
          checked(invitationsSchema, await pendingInvitations(sharingContext(context), listId)),
        signal,
      ),
    cancelInvitation: (listId, invitationId) =>
      change("cancelInvitation", listId, (context) =>
        cancelInvitation(context, listId, invitationId),
      ),
    removeCollaborator: (listId, accountId) =>
      change("removeCollaborator", listId, (context) =>
        removeCollaborator(context, listId, accountId),
      ),
    leaveList: (listId) => change("leaveList", listId, (context) => leaveList(context, listId)),
    stopSharing: (listId) =>
      change("stopSharing", listId, (context) => stopSharing(context, listId)),
  };
}
