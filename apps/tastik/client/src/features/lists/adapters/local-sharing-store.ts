import type { InvitationRecord, SharingStore } from "@tastik/server/domain";
import { compareText, type LocalTastikWorld } from "./local-world.ts";

function invitationOf({ id, email, createdAt }: InvitationRecord) {
  return { id, email, createdAt };
}

export function localSharingStore({ tables, people }: LocalTastikWorld): SharingStore {
  function editorsOf(listId: string) {
    return tables.members
      .filter((member) => member.listId === listId)
      .map(({ accountId }) => accountId);
  }

  function oldestFirst(chosen: (invitation: InvitationRecord) => boolean) {
    return tables.invitations.filter(chosen).sort((a, b) => compareText(a.createdAt, b.createdAt));
  }

  function removeMembers(listId: string, accountIds: readonly string[]) {
    const kept = (row: { listId: string; accountId: string }) =>
      row.listId !== listId || !accountIds.includes(row.accountId);
    tables.members = tables.members.filter(kept);
    tables.listPreferences = tables.listPreferences.filter(kept);
  }

  async function deleteInvitation(invitationId: string) {
    tables.invitations = tables.invitations.filter(({ id }) => id !== invitationId);
  }

  return {
    account: async (accountId) => people.get(accountId),
    memberEmails: async (listId) =>
      editorsOf(listId).flatMap((accountId) => people.get(accountId)?.email ?? []),
    memberIds: async (listId) => editorsOf(listId),
    invitations: async (listId) =>
      oldestFirst((invitation) => invitation.listId === listId).map(invitationOf),
    invitation: async (invitationId) => tables.invitations.find(({ id }) => id === invitationId),
    invitationsFor: async (email) =>
      oldestFirst((invitation) => invitation.email === email).flatMap((invitation) => {
        const list = tables.lists.find(({ id }) => id === invitation.listId);
        const owner = list && people.get(list.ownerId);
        if (!owner) return [];
        const { id, name, kind, icon, color } = list;
        return {
          id: invitation.id,
          createdAt: invitation.createdAt,
          list: { id, name, kind, icon, color },
          from: { name: owner.name, email: owner.email },
        };
      }),
    async insertInvitation(invitation) {
      tables.invitations = [...tables.invitations, invitation];
    },
    deleteInvitation,
    async acceptInvitation({ id, listId }, accountId, joinedAt) {
      if (!tables.invitations.some((invitation) => invitation.id === id)) return false;
      if (!editorsOf(listId).includes(accountId)) {
        tables.members = [...tables.members, { listId, accountId, joinedAt }];
      }
      await deleteInvitation(id);
      return true;
    },
    removeMember: async (listId, accountId) => removeMembers(listId, [accountId]),
    async stopSharing(listId) {
      removeMembers(listId, editorsOf(listId));
      tables.invitations = tables.invitations.filter((invitation) => invitation.listId !== listId);
    },
  };
}
