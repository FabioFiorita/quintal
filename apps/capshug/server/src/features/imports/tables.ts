import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { legacySourceVersions } from "@capshug/contracts";
import { user } from "@quintal/auth/server";

export const legacyImports = sqliteTable("legacy_imports", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  importedAt: text("imported_at").notNull(),
  sourceVersion: text("source_version", { enum: legacySourceVersions }).notNull(),
  medicinesCount: integer("medicines_count").notNull(),
  schedulesCount: integer("schedules_count").notNull(),
  dosesCount: integer("doses_count").notNull(),
  refillsCount: integer("refills_count").notNull(),
  badgesCount: integer("badges_count").notNull(),
});
