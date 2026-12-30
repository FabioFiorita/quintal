import { reviewParts } from "@porcelain/contracts/rules";
import { user } from "@quintal/auth/server";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

const ofAccount = () =>
  text("account_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const projects = sqliteTable(
  "projects",
  {
    id: text().primaryKey(),
    accountId: ofAccount(),
    machineId: text("machine_id").notNull(),
    changedAt: text("changed_at").notNull(),
    record: text().notNull(),
  },
  (table) => [index("projects_account").on(table.accountId, table.machineId)],
);

export const samples = sqliteTable(
  "samples",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    area: text().notNull(),
    lookedAt: text("looked_at").notNull(),
    record: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.area] })],
);

export const topics = sqliteTable(
  "topics",
  {
    id: text().primaryKey(),
    accountId: ofAccount(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    version: integer().notNull(),
    headSha: text("head_sha").notNull(),
    createdAt: text("created_at").notNull(),
    record: text().notNull(),
    listed: text().notNull(),
  },
  (table) => [
    index("topics_account").on(table.accountId, table.createdAt),
    index("topics_project").on(table.projectId),
  ],
);

export const topicParts = sqliteTable(
  "topic_parts",
  {
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    part: text({ enum: reviewParts }).notNull(),
    id: text().notNull(),
    position: integer().notNull(),
    record: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.topicId, table.part, table.id] })],
);

export const topicFiles = sqliteTable(
  "topic_files",
  {
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    name: text().notNull(),
    size: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.topicId, table.name] })],
);
