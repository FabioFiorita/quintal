import type {
  Claim,
  Comment,
  Delivery,
  Evidence,
  Explainer,
  MadeGroups,
  Places,
  Project,
  Reading,
  ReviewedRange,
  ReviewMark,
  Topic,
} from "@porcelain/contracts";
import { integer, primaryKey, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export interface PartRecords {
  explainer: Explainer;
  claim: Claim;
  comment: Comment;
  evidence: Evidence;
  delivery: Delivery;
  groups: MadeGroups;
  range: ReviewedRange;
  reviewed: ReviewMark;
}

export const projects = sqliteTable("projects", {
  id: text().primaryKey(),
  name: text().notNull().unique(),
  changedAt: text("changed_at").notNull(),
  record: text({ mode: "json" }).$type<Project>().notNull(),
});

const ofProject = () =>
  text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" });

export const places = sqliteTable("places", {
  projectId: ofProject().primaryKey(),
  record: text({ mode: "json" }).$type<Places>().notNull(),
});

export const readings = sqliteTable(
  "readings",
  {
    projectId: ofProject(),
    area: text().notNull(),
    readAt: text("read_at").notNull(),
    record: text({ mode: "json" }).$type<Reading>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.area] })],
);

export const topics = sqliteTable(
  "topics",
  {
    id: text().primaryKey(),
    projectId: ofProject(),
    slug: text().notNull(),
    createdAt: text("created_at").notNull(),
    record: text({ mode: "json" }).$type<Topic>().notNull(),
  },
  (table) => [unique("topics_slug").on(table.projectId, table.slug)],
);

export const topicParts = sqliteTable(
  "topic_parts",
  {
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    part: text().$type<keyof PartRecords>().notNull(),
    id: text().notNull(),
    position: integer().notNull(),
    record: text({ mode: "json" }).$type<PartRecords[keyof PartRecords]>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.topicId, table.part, table.id] })],
);
