import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { listColors, listIcons } from "@tastik/contracts";
import { user } from "@quintal/auth/server";

export const lists = sqliteTable(
  "lists",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    ownerId: text("owner_id").notNull(),
    name: text().notNull(),
    kind: text({ enum: ["simple", "stepper", "calculator", "kanban", "multi"] }).notNull(),
    showTotal: integer("show_total", { mode: "boolean" }).notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    icon: text({ enum: listIcons }).notNull().default("list"),
    color: text({ enum: listColors }).notNull().default("stone"),
    hideCheckboxes: integer("hide_checkboxes", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [
    index("lists_owner_created").on(table.ownerId, table.createdAt, table.sequence),
    check(
      "lists_kind",
      sql`${table.kind} in ('simple', 'stepper', 'calculator', 'kanban', 'multi')`,
    ),
  ],
);

export const items = sqliteTable(
  "items",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    kind: text({ enum: ["simple", "stepper", "calculator", "kanban"] }).notNull(),
    name: text().notNull(),
    done: integer({ mode: "boolean" }),
    count: real(),
    step: real(),
    amount: real(),
    stage: text({ enum: ["todo", "doing", "done"] }),
    position: real().notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    notes: text().notNull().default(""),
    url: text(),
    version: integer().notNull().default(1),
    tagId: text("tag_id"),
    addedBy: text("added_by"),
  },
  (table) => [
    index("items_list_position").on(table.listId, table.position, table.sequence),
    check("items_kind", sql`${table.kind} in ('simple', 'stepper', 'calculator', 'kanban')`),
    check(
      "items_stage",
      sql`${table.stage} is null or ${table.stage} in ('todo', 'doing', 'done')`,
    ),
  ],
);

export const listPreferences = sqliteTable(
  "list_preferences",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    showCompleted: integer("show_completed", { mode: "boolean" }).notNull(),
    itemSort: text("item_sort", { enum: ["manual", "created", "updated", "name"] }).notNull(),
    itemSortAscending: integer("item_sort_ascending", { mode: "boolean" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.listId] }),
    index("list_preferences_list").on(table.listId),
  ],
);

export const accountPreferences = sqliteTable("account_preferences", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  listSort: text("list_sort", { enum: ["created", "updated", "name"] }).notNull(),
  listSortAscending: integer("list_sort_ascending", { mode: "boolean" }).notNull(),
  lastListId: text("last_list_id"),
});

export const tags = sqliteTable(
  "tags",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    listId: text("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    name: text().notNull(),
    nameKey: text("name_key").notNull(),
  },
  (table) => [uniqueIndex("tags_list_name").on(table.listId, table.nameKey)],
);

export const starterLists = sqliteTable("starter_lists", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  listId: text("list_id").notNull(),
  createdAt: text("created_at").notNull(),
});
