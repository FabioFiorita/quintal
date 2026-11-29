import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const greetings = sqliteTable(
  "greetings",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    name: text().notNull(),
    message: text().notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("greetings_created_at").on(table.createdAt, table.sequence)],
);
