import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";

export const rhythmChapters = sqliteTable(
  "rhythm_chapters",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    milestone: integer().notNull(),
    unlockedAt: text("unlocked_at").notNull(),
    facts: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.milestone] })],
);
