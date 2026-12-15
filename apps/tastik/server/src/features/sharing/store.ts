import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { user } from "@quintal/auth/server";
import { listPreferences, lists } from "../lists/tables.ts";
import type { SharingStore } from "./domain.ts";
import { listInvitations, listMembers } from "./tables.ts";

export function sharingStore(binding: D1Database): SharingStore {
  const db = drizzle(binding);
  const invitationColumns = {
    id: listInvitations.id,
    email: listInvitations.email,
    createdAt: listInvitations.createdAt,
  };

  return {
    async account(accountId) {
      const [row] = await db
        .select({ email: user.email, emailVerified: user.emailVerified, name: user.name })
        .from(user)
        .where(eq(user.id, accountId));
      return row;
    },
    async memberEmails(listId) {
      const rows = await db
        .select({ email: user.email })
        .from(listMembers)
        .innerJoin(user, eq(user.id, listMembers.accountId))
        .where(eq(listMembers.listId, listId));
      return rows.map((row) => row.email);
    },
    async memberIds(listId) {
      const rows = await db
        .select({ id: listMembers.accountId })
        .from(listMembers)
        .where(eq(listMembers.listId, listId));
      return rows.map((row) => row.id);
    },
    async invitations(listId) {
      return db
        .select(invitationColumns)
        .from(listInvitations)
        .where(eq(listInvitations.listId, listId))
        .orderBy(asc(listInvitations.createdAt), asc(listInvitations.sequence));
    },
    async invitation(invitationId) {
      const [row] = await db
        .select({
          ...invitationColumns,
          listId: listInvitations.listId,
          invitedBy: listInvitations.invitedBy,
        })
        .from(listInvitations)
        .where(eq(listInvitations.id, invitationId));
      return row;
    },
    async invitationsFor(email) {
      const rows = await db
        .select({
          id: listInvitations.id,
          createdAt: listInvitations.createdAt,
          list: {
            id: lists.id,
            name: lists.name,
            kind: lists.kind,
            icon: lists.icon,
            color: lists.color,
          },
          from: { name: user.name, email: user.email },
        })
        .from(listInvitations)
        .innerJoin(lists, eq(lists.id, listInvitations.listId))
        .innerJoin(user, eq(user.id, lists.ownerId))
        .where(eq(listInvitations.email, email))
        .orderBy(asc(listInvitations.createdAt), asc(listInvitations.sequence));
      return rows;
    },
    async insertInvitation(invitation) {
      await db.insert(listInvitations).values(invitation);
    },
    async deleteInvitation(invitationId) {
      await db.delete(listInvitations).where(eq(listInvitations.id, invitationId));
    },
    async acceptInvitation(invitation, accountId, at) {
      const pending = eq(listInvitations.id, invitation.id);
      const [, removed] = await db.batch([
        db
          .insert(listMembers)
          .select(
            db
              .select({
                listId: listInvitations.listId,
                accountId: sql<string>`${accountId}`.as("account_id"),
                joinedAt: sql<string>`${at}`.as("joined_at"),
              })
              .from(listInvitations)
              .where(pending),
          )
          .onConflictDoNothing(),
        db.delete(listInvitations).where(pending).returning({ id: listInvitations.id }),
      ]);
      return removed.length > 0;
    },
    async removeMember(listId, accountId) {
      await db.batch([
        db
          .delete(listPreferences)
          .where(and(eq(listPreferences.listId, listId), eq(listPreferences.accountId, accountId))),
        db
          .delete(listMembers)
          .where(and(eq(listMembers.listId, listId), eq(listMembers.accountId, accountId))),
      ]);
    },
    async stopSharing(listId) {
      const editors = db
        .select({ id: listMembers.accountId })
        .from(listMembers)
        .where(eq(listMembers.listId, listId));
      await db.batch([
        db
          .delete(listPreferences)
          .where(
            and(eq(listPreferences.listId, listId), inArray(listPreferences.accountId, editors)),
          ),
        db.delete(listMembers).where(eq(listMembers.listId, listId)),
        db.delete(listInvitations).where(eq(listInvitations.listId, listId)),
      ]);
    },
  };
}
