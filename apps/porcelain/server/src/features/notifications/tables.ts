import { session } from "@quintal/auth/server";
import type { Locale } from "@quintal/i18n/locales";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const phones = sqliteTable("phones", {
  sessionId: text("session_id")
    .primaryKey()
    .references(() => session.id, { onDelete: "cascade" }),
  pushToken: text("push_token").notNull().unique(),
  language: text().$type<Locale>().notNull(),
});
