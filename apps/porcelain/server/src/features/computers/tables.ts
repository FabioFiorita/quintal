import type { News } from "@porcelain/contracts";
import { user } from "@quintal/auth/server";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const computers = sqliteTable(
  "computers",
  {
    id: text().primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text().notNull(),
    host: text().notNull().unique(),
    tunnelId: text("tunnel_id").notNull(),
    dnsRecordId: text("dns_record_id").notNull(),
    secretHash: text("secret_hash").unique(),
    linkedAt: text("linked_at").notNull(),
    machineId: text("machine_id"),
    news: text({ mode: "json" }).$type<News>(),
  },
  (table) => [index("computers_account").on(table.accountId)],
);
