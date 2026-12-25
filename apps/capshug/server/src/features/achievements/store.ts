import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { AchievementStore } from "./domain.ts";
import { achievements } from "./tables.ts";

export function achievementStore(binding: D1Database): AchievementStore {
  const db = drizzle(binding);

  return {
    async earned(accountId) {
      return db
        .select({ badge: achievements.badge, earnedAt: achievements.earnedAt })
        .from(achievements)
        .where(eq(achievements.accountId, accountId));
    },
    async award(accountId, badges, earnedAt) {
      if (badges.length === 0) return;
      await db
        .insert(achievements)
        .values(badges.map((badge) => ({ accountId, badge, earnedAt })))
        .onConflictDoNothing();
    },
  };
}
