import { user } from "@quintal/auth/server";
import { eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { pendingCustomerDeletions as pending } from "./tables.ts";

export function customerDeletionStore(binding: D1Database) {
  const db = drizzle(binding);
  return {
    async postpone(accountId: string) {
      const attemptedAt = new Date().toISOString();
      await db
        .insert(pending)
        .values({ accountId, attemptedAt })
        .onConflictDoUpdate({ target: pending.accountId, set: { attemptedAt } });
    },
    async deletedAccounts(limit: number) {
      return db
        .select({ accountId: pending.accountId })
        .from(pending)
        .leftJoin(user, eq(user.id, pending.accountId))
        .where(isNull(user.id))
        .orderBy(pending.attemptedAt)
        .limit(limit);
    },
    async complete(accountId: string) {
      await db.delete(pending).where(eq(pending.accountId, accountId));
    },
  };
}
