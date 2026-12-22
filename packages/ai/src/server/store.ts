import { and, eq, gt, lte, sql } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import type { AiUsageStore } from "./domain.ts";
import { aiUsage } from "./tables.ts";

export function aiUsageStore(binding: AnyD1Database): AiUsageStore {
  const db = drizzle(binding);
  const row = (accountId: string, month: string) =>
    and(eq(aiUsage.accountId, accountId), eq(aiUsage.month, month));
  return {
    async claim(accountId, month, limit, requests = 1) {
      if (requests > limit) return false;
      const claimed = await db
        .insert(aiUsage)
        .values({ accountId, month, used: requests })
        .onConflictDoUpdate({
          target: [aiUsage.accountId, aiUsage.month],
          set: { used: sql`${aiUsage.used} + ${requests}` },
          setWhere: lte(aiUsage.used, limit - requests),
        })
        .returning({ used: aiUsage.used });
      return claimed.length > 0;
    },
    async release(accountId, month) {
      await db
        .update(aiUsage)
        .set({ used: sql`${aiUsage.used} - 1` })
        .where(and(row(accountId, month), gt(aiUsage.used, 0)));
    },
    async used(accountId, month) {
      const [found] = await db
        .select({ used: aiUsage.used })
        .from(aiUsage)
        .where(row(accountId, month));
      return found?.used ?? 0;
    },
  };
}
