import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";
import { lists } from "../lists/tables.ts";

export const listMembers = sqliteTable(
  "list_members",
  {
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    joinedAt: text("joined_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.listId, table.accountId] }),
    index("list_members_account").on(table.accountId),
  ],
);

export const listInvitations = sqliteTable(
  "list_invitations",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    email: text().notNull(),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("list_invitations_list_email").on(table.listId, table.email),
    index("list_invitations_email").on(table.email),
  ],
);
