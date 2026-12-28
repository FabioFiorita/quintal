import { user } from "@quintal/auth/server";
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const machines = sqliteTable(
  "machines",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    id: text().notNull(),
    name: text().notNull(),
    tailscaleUrl: text("tailscale_url"),
    lanUrl: text("lan_url"),
    protocolVersion: integer("protocol_version").notNull(),
    lastSeenAt: text("last_seen_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.id] })],
);
