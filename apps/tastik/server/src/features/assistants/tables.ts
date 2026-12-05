import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { assistantScopes } from "@tastik/contracts";
import { user } from "@quintal/auth/server";

export const oauthClients = sqliteTable("oauth_clients", {
  id: text().primaryKey(),
  name: text(),
  redirectUris: text("redirect_uris", { mode: "json" }).$type<string[]>().notNull(),
  createdAt: text("created_at").notNull(),
});

export const oauthCodes = sqliteTable(
  "oauth_codes",
  {
    codeHash: text("code_hash").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClients.id, { onDelete: "cascade" }),
    redirectUri: text("redirect_uri").notNull(),
    codeChallenge: text("code_challenge").notNull(),
    scope: text({ enum: assistantScopes }).notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [
    index("oauth_codes_account").on(table.accountId),
    index("oauth_codes_client").on(table.clientId),
  ],
);

export const assistants = sqliteTable(
  "assistants",
  {
    id: text().primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClients.id, { onDelete: "cascade" }),
    scope: text({ enum: assistantScopes }).notNull(),
    connectedAt: text("connected_at").notNull(),
    lastUsedAt: text("last_used_at"),
  },
  (table) => [
    index("assistants_account").on(table.accountId, table.connectedAt),
    index("assistants_client").on(table.clientId),
  ],
);

export const assistantTokens = sqliteTable(
  "assistant_tokens",
  {
    tokenHash: text("token_hash").primaryKey(),
    assistantId: text("assistant_id")
      .notNull()
      .references(() => assistants.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text({ enum: ["access", "refresh"] }).notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [
    index("assistant_tokens_assistant").on(table.assistantId),
    index("assistant_tokens_account").on(table.accountId),
    index("assistant_tokens_expires").on(table.expiresAt),
  ],
);

export const assistantUploads = sqliteTable(
  "assistant_uploads",
  {
    tokenHash: text("token_hash").primaryKey(),
    assistantId: text("assistant_id")
      .notNull()
      .references(() => assistants.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    listId: text("list_id").notNull(),
    itemId: text("item_id").notNull(),
    name: text().notNull(),
    type: text().notNull(),
    size: integer().notNull(),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => [
    index("assistant_uploads_assistant").on(table.assistantId),
    index("assistant_uploads_account").on(table.accountId),
  ],
);
