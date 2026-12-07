import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";

export const subscriptions = sqliteTable(
  "subscriptions",
  {
    accountId: text("account_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    active: integer({ mode: "boolean" }).notNull(),
    expiresAt: text("expires_at"),
    checkedAt: text("checked_at").notNull(),
    locale: text(),
    timeZone: text("time_zone"),
  },
  (table) => [index("subscriptions_expires_at").on(table.expiresAt)],
);

export const trialReminders = sqliteTable(
  "trial_reminders",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    periodEndsAt: text("period_ends_at").notNull(),
    state: text({ enum: ["sending", "sent", "not_a_trial"] }).notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.periodEndsAt] }),
    check("trial_reminders_state", sql`${table.state} in ('sending', 'sent', 'not_a_trial')`),
  ],
);
