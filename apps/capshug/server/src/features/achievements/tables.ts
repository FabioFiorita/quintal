import { primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { badges } from "@capshug/contracts";
import { user } from "@quintal/auth/server";

export const achievements = sqliteTable(
  "achievements",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    badge: text({ enum: badges }).notNull(),
    earnedAt: text("earned_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.badge] })],
);
