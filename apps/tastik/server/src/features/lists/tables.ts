import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
    count: integer(),
    step: integer(),
    amount: real(),
    stage: text({ enum: ["todo", "doing", "done"] }),
    position: real().notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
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
