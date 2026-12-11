import { foreignKey, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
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

export const rhythmChapterSentences = sqliteTable(
  "rhythm_chapter_sentences",
  {
    accountId: text("account_id").notNull(),
    milestone: integer().notNull(),
    language: text().notNull(),
    sentences: text().notNull(),
    writtenAt: text("written_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.milestone, table.language] }),
    foreignKey({
      columns: [table.accountId, table.milestone],
      foreignColumns: [rhythmChapters.accountId, rhythmChapters.milestone],
    }).onDelete("cascade"),
  ],
);
