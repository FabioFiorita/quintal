import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";

export const subscriptions = sqliteTable("subscriptions", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  active: integer({ mode: "boolean" }).notNull(),
  expiresAt: text("expires_at"),
  checkedAt: text("checked_at").notNull(),
});
