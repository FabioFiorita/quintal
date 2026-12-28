import type { SyncedTopic } from "@porcelain/contracts";
import { user } from "@quintal/auth/server";
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const syncedTopics = sqliteTable(
  "synced_topics",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topicId: text("topic_id").notNull(),
    projectId: text("project_id").notNull(),
    version: integer().notNull(),
    updatedAt: text("updated_at").notNull(),
    record: text({ mode: "json" }).$type<SyncedTopic>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.topicId] })],
);
