import { languages, themes } from "@porcelain/contracts";
import { user } from "@quintal/auth/server";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const preferences = sqliteTable("preferences", {
  accountId: text("account_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  theme: text({ enum: themes }).notNull(),
  language: text({ enum: languages }),
  defaultMachineId: text("default_machine_id"),
});
