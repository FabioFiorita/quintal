import { and, desc, eq, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { AssistantStore } from "./domain.ts";
import {
  assistants,
  assistantTokens,
  assistantUploads,
  oauthClients,
  oauthCodes,
} from "./tables.ts";

export function assistantStore(binding: D1Database): AssistantStore {
  const db = drizzle(binding);

  const assistantColumns = {
    id: assistants.id,
    accountId: assistants.accountId,
    clientId: assistants.clientId,
    scope: assistants.scope,
  };

  return {
    async insertClient(client) {
      await db.insert(oauthClients).values(client);
    },
    async client(clientId) {
      const [row] = await db.select().from(oauthClients).where(eq(oauthClients.id, clientId));
      return row;
    },
    async insertCode(codeHash, code) {
      await db.insert(oauthCodes).values({ codeHash, ...code });
    },
    async takeCode(codeHash) {
      const [row] = await db
        .delete(oauthCodes)
        .where(eq(oauthCodes.codeHash, codeHash))
        .returning();
      if (!row) return undefined;
      const { codeHash: _codeHash, ...code } = row;
      return code;
    },
    async connect(assistant, connectedAt, tokens) {
      await db.batch([
        db
          .delete(assistants)
          .where(
            and(
              eq(assistants.accountId, assistant.accountId),
              eq(assistants.clientId, assistant.clientId),
            ),
          ),
        db.insert(assistants).values({ ...assistant, connectedAt }),
        db.insert(assistantTokens).values(tokens),
      ]);
    },
    async takeRefreshToken(tokenHash) {
      const [row] = await db
        .delete(assistantTokens)
        .where(and(eq(assistantTokens.tokenHash, tokenHash), eq(assistantTokens.kind, "refresh")))
        .returning();
      return row;
    },
    async insertTokens(tokens) {
      await db.insert(assistantTokens).values(tokens);
    },
    async assistant(assistantId) {
      const [row] = await db
        .select(assistantColumns)
        .from(assistants)
        .where(eq(assistants.id, assistantId));
      return row;
    },
    async accessToken(tokenHash) {
      const [row] = await db
        .select({ ...assistantColumns, expiresAt: assistantTokens.expiresAt })
        .from(assistantTokens)
        .innerJoin(assistants, eq(assistants.id, assistantTokens.assistantId))
        .where(and(eq(assistantTokens.tokenHash, tokenHash), eq(assistantTokens.kind, "access")));
      return row;
    },
    async markUsed(assistantId, usedAt) {
      await db.update(assistants).set({ lastUsedAt: usedAt }).where(eq(assistants.id, assistantId));
    },
    async connected(accountId) {
      return db
        .select({
          id: assistants.id,
          clientName: oauthClients.name,
          scope: assistants.scope,
          connectedAt: assistants.connectedAt,
          lastUsedAt: assistants.lastUsedAt,
        })
        .from(assistants)
        .innerJoin(oauthClients, eq(oauthClients.id, assistants.clientId))
        .where(eq(assistants.accountId, accountId))
        .orderBy(desc(assistants.connectedAt));
    },
    async disconnect(accountId, assistantId) {
      const removed = await db
        .delete(assistants)
        .where(and(eq(assistants.id, assistantId), eq(assistants.accountId, accountId)))
        .returning({ id: assistants.id });
      return removed.length > 0;
    },
    async insertUpload(tokenHash, link) {
      await db.insert(assistantUploads).values({ tokenHash, ...link });
    },
    async upload(tokenHash) {
      const [row] = await db
        .select()
        .from(assistantUploads)
        .where(eq(assistantUploads.tokenHash, tokenHash));
      if (!row) return undefined;
      const { tokenHash: _tokenHash, ...link } = row;
      return link;
    },
    async takeUpload(tokenHash) {
      const [row] = await db
        .delete(assistantUploads)
        .where(eq(assistantUploads.tokenHash, tokenHash))
        .returning();
      if (!row) return undefined;
      const { tokenHash: _tokenHash, ...link } = row;
      return link;
    },
    async removeExpired(now) {
      await db.batch([
        db.delete(oauthCodes).where(lt(oauthCodes.expiresAt, now)),
        db.delete(assistantTokens).where(lt(assistantTokens.expiresAt, now)),
        db.delete(assistantUploads).where(lt(assistantUploads.expiresAt, now)),
      ]);
    },
  };
}
