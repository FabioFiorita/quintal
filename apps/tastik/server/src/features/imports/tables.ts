import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";
import { lists } from "../lists/tables.ts";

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

export const v4ActiveLists = sqliteTable(
  "v4_active_lists",
  {
    sequence: integer().primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => v4Imports.accountId, { onDelete: "cascade" }),
    listId: text("list_id")
      .notNull()
      .unique()
      .references(() => lists.id, { onDelete: "cascade" }),
  },
  (table) => [index("v4_active_lists_account").on(table.accountId)],
);
