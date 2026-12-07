import { index, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "@quintal/auth/server";

export const appOpens = sqliteTable(
  "app_opens",
  {
    accountId: text("account_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    openedAt: text("opened_at").notNull(),
    language: text(),
    timeZone: text("time_zone"),
  },
  (table) => [index("app_opens_opened_at").on(table.openedAt)],
);

export const idleAccounts = sqliteTable(
  "idle_accounts",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    openedAt: text("opened_at").notNull(),
    askedAt: text("asked_at"),
    firstWarningAt: text("first_warning_at"),
    finalWarningAt: text("final_warning_at"),
    deletesAt: text("deletes_at"),
    claimedAt: text("claimed_at"),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.openedAt] })],
);
