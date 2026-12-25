import type { Role } from "@tastik/contracts";
import { user } from "@quintal/auth/server";
import { and, asc, eq, exists, inArray, or, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { listInvitations, listMembers } from "../../sharing/tables.ts";
import { lists } from "../tables.ts";

export const listReference = {
  id: lists.id,
  name: lists.name,
  kind: lists.kind,
  icon: lists.icon,
  color: lists.color,
};

export const listColumns = {
  ...listReference,
  hideCheckboxes: lists.hideCheckboxes,
  showTotal: lists.showTotal,
  createdAt: lists.createdAt,
  updatedAt: lists.updatedAt,
};

export function accessibleBy(db: DrizzleD1Database, accountId: string) {
  return or(
    eq(lists.ownerId, accountId),
    inArray(
      lists.id,
      db
        .select({ listId: listMembers.listId })
        .from(listMembers)
        .where(eq(listMembers.accountId, accountId)),
    ),
  );
}

export function accessColumns(db: DrizzleD1Database, accountId: string) {
  return {
    role: sql<Role>`case when ${lists.ownerId} = ${accountId} then 'owner' else 'editor' end`,
    shared: sql<boolean>`(${exists(
      db
        .select({ listId: listMembers.listId })
        .from(listMembers)
        .where(eq(listMembers.listId, lists.id)),
    )} or ${exists(
      db
        .select({ listId: listInvitations.listId })
        .from(listInvitations)
        .where(eq(listInvitations.listId, lists.id)),
    )})`.mapWith(Boolean),
  };
}

export function listQuery(db: DrizzleD1Database, accountId: string, listId: string) {
  return db
    .select({ ...listColumns, ...accessColumns(db, accountId) })
    .from(lists)
    .where(and(eq(lists.id, listId), accessibleBy(db, accountId)));
}

const person = { id: user.id, name: user.name, email: user.email };

export function ownerQuery(db: DrizzleD1Database, listId: string) {
  return db
    .select(person)
    .from(lists)
    .innerJoin(user, eq(user.id, lists.ownerId))
    .where(eq(lists.id, listId));
}

export function editorsQuery(db: DrizzleD1Database, listId: string) {
  return db
    .select(person)
    .from(listMembers)
    .innerJoin(user, eq(user.id, listMembers.accountId))
    .where(eq(listMembers.listId, listId))
    .orderBy(asc(listMembers.joinedAt), asc(user.email));
}
