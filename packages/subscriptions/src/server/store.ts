import { eq } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import type { SubscriptionStore } from "./domain.ts";
import { subscriptions } from "./tables.ts";

export function subscriptionStore(binding: AnyD1Database): SubscriptionStore {
  const db = drizzle(binding);
  return {
    async get(accountId) {
      const [row] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.accountId, accountId));
      return row
        ? { active: row.active, expiresAt: row.expiresAt, checkedAt: row.checkedAt }
        : null;
    },
    async save(accountId, subscription) {
      await db
        .insert(subscriptions)
        .values({ accountId, ...subscription })
        .onConflictDoUpdate({ target: subscriptions.accountId, set: subscription });
    },
  };
}
