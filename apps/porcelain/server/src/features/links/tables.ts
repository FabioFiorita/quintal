import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const computerLinks = sqliteTable("computer_links", {
  codeHash: text("code_hash").primaryKey(),
  secretHash: text("secret_hash").notNull().unique(),
  name: text().notNull(),
  computerId: text("computer_id"),
  expiresAt: text("expires_at").notNull(),
});
