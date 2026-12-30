import { user } from "@quintal/auth/server";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const reviewSettings = sqliteTable("review_settings", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  archiveAfterDays: integer("archive_after_days"),
  deleteAfterDays: integer("delete_after_days"),
  archiveMerged: integer("archive_merged", { mode: "boolean" }).notNull(),
});
