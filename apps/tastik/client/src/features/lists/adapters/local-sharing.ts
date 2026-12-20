import {
  invitationSchema,
  invitationsSchema,
  inviteSchema,
  listSchema,
  receivedInvitationsSchema,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "./local-answers.ts";
import type { LocalSession } from "./local-session.ts";
import {
  canOpen,
  findList,
  membersOf,
  ownerLapsed,
  ownersList,
  replaceList,
  summaryOf,
  withoutEditors,
  type LocalTastikWorld,
  type Person,
  type StoredList,
} from "./local-world.ts";

function emailKey(email: string) {
  return email.trim().toLowerCase();
}

function invitationFor(world: LocalTastikWorld, me: Person, invitationId: string) {
  const list = world.lists.find((entry) =>
    entry.invitations.some(
      (invitation) => invitation.id === invitationId && invitation.email === emailKey(me.email),
    ),
  );
  return list ?? fail(404, "invitation_not_found");
}

function withoutInvitation(list: StoredList, invitationId: string): StoredList {
  return {
    ...list,
    invitations: list.invitations.filter((invitation) => invitation.id !== invitationId),
  };
}

function removeEditors(world: LocalTastikWorld, list: StoredList, accountIds: readonly string[]) {
  for (const watcher of world.watchers) {
    if (watcher.listId !== list.id || !accountIds.includes(watcher.accountId)) continue;
    world.watchers.delete(watcher);
    queueMicrotask(() => {
      watcher.watch.ended();
      watcher.watch.changed();
    });
  }
  replaceList(
    world,
    withoutEditors(list, (editor) => accountIds.includes(editor)),
  );
}

export function localSharing({
  world,
  limits,
  begin,
  beginRead,
  beginSubscribed,
  now,
  newId,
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
  return {
    async receivedInvitations(signal) {
      const me = await beginRead("receivedInvitations", signal);
      if (!me.emailVerified) return [];
      const email = emailKey(me.email);
      const received = world.lists.flatMap((list) =>
        list.invitations
          .filter((invitation) => invitation.email === email)
          .map((invitation) => {
            const owner = world.people.get(list.owner)!;
            const { id, name, kind, icon, color } = list;
            return {
              id: invitation.id,
              createdAt: invitation.createdAt,
              list: { id, name, kind, icon, color },
              from: { name: owner.name, email: owner.email },
            };
          }),
      );
      return checked(
        receivedInvitationsSchema,
        received.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      );
    },
    async acceptInvitation(invitationId) {
      const me = await begin("acceptInvitation");
      const list = invitationFor(world, me, invitationId);
      if (!me.emailVerified) fail(403, "email_not_verified");
      if (ownerLapsed(world, list)) fail(402, "owner_subscription_required");
      const joined = canOpen(list, me.id)
        ? list.editors
        : [...list.editors, { id: me.id, joinedAt: now() }];
      const next = { ...withoutInvitation(list, invitationId), editors: joined };
      replaceList(world, next);
      return checked(listSchema, summaryOf(world, me, next));
    },
    async declineInvitation(invitationId) {
      const me = await begin("declineInvitation");
      replaceList(world, withoutInvitation(invitationFor(world, me, invitationId), invitationId));
    },
    async invite(listId, input) {
      const me = await beginSubscribed("invite");
      const list = ownersList(world, me, listId);
      if (!me.emailVerified) fail(403, "email_not_verified");
      const email = emailKey(parse(inviteSchema, input).email);
      if (membersOf(world, list).some((member) => emailKey(member.email) === email)) {
        fail(409, "already_on_list");
      }
      const existing = list.invitations.find((invitation) => invitation.email === email);
      if (existing) return checked(invitationSchema, existing);
      if (list.editors.length + list.invitations.length >= limits.collaboratorsPerList) {
        fail(409, "collaborator_limit_reached");
      }
      const invitation = { id: newId(), email, createdAt: now() };
      replaceList(world, { ...list, invitations: [...list.invitations, invitation] });
      return checked(invitationSchema, invitation);
    },
    async pendingInvitations(listId, signal) {
      const me = await beginRead("pendingInvitations", signal);
      return checked(invitationsSchema, ownersList(world, me, listId).invitations);
    },
    async cancelInvitation(listId, invitationId) {
      const me = await begin("cancelInvitation");
      const list = ownersList(world, me, listId);
      if (!list.invitations.some((invitation) => invitation.id === invitationId)) {
        fail(404, "invitation_not_found");
      }
      replaceList(world, withoutInvitation(list, invitationId));
    },
    async removeCollaborator(listId, accountId) {
      const me = await begin("removeCollaborator");
      const list = ownersList(world, me, listId);
      if (!list.editors.some((editor) => editor.id === accountId)) {
        fail(404, "collaborator_not_found");
      }
      removeEditors(world, list, [accountId]);
    },
    async leaveList(listId) {
      const me = await begin("leaveList");
      const list = findList(world, me, listId);
      if (list.owner === me.id) fail(403, "forbidden");
      removeEditors(world, list, [me.id]);
    },
    async stopSharing(listId) {
      const me = await begin("stopSharing");
      const list = ownersList(world, me, listId);
      removeEditors(
        world,
        { ...list, invitations: [] },
        list.editors.map((editor) => editor.id),
      );
    },
  };
}
