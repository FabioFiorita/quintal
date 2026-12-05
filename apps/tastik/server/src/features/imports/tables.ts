import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";

export const v4Imports = sqliteTable("v4_imports", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  importedAt: text("imported_at").notNull(),
  listsCount: integer("lists_count").notNull(),
  itemsCount: integer("items_count").notNull(),
  tagsCount: integer("tags_count").notNull(),
  clampedStepperCount: integer("clamped_stepper_count").notNull(),
});
