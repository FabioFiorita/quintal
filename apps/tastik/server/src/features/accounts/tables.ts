import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const pendingCustomerDeletions = sqliteTable("pending_customer_deletions", {
  accountId: text("account_id").primaryKey(),
  attemptedAt: text("attempted_at").notNull(),
});
