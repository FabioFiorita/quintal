import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { computers } from "../computers/tables.ts";
import { session } from "@quintal/auth/server";

export const visits = sqliteTable(
  "visits",
  {
    id: text().primaryKey(),
    computerId: text("computer_id")
      .notNull()
      .references(() => computers.id, { onDelete: "cascade" }),
    sessionId: text("session_id")
      .notNull()
      .references(() => session.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").unique(),
    codeExpiresAt: text("code_expires_at").notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [
    index("visits_computer").on(table.computerId),
    index("visits_session").on(table.sessionId),
  ],
);
