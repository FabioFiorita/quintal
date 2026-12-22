import type { Badge } from "@capshug/contracts";
import { and, eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { doses } from "../doses/tables.ts";
import { medicines, people } from "../medicines/tables.ts";
import type { TakenDose } from "../reports/domain.ts";
import type { AchievementStore } from "./domain.ts";
import { achievements } from "./tables.ts";

export function achievementStore(binding: D1Database): AchievementStore<Badge> {
  const db = drizzle(binding);

  return {
    async takenDoses(accountId) {
      const rows = await db
        .select({ source: doses.source, dueAt: doses.dueAt, takenAt: doses.takenAt })
        .from(doses)
        .where(
          and(
            inArray(
              doses.medicineId,
              db
                .select({ id: medicines.id })
                .from(medicines)
                .innerJoin(people, eq(people.id, medicines.personId))
                .where(and(eq(people.accountId, accountId), eq(people.isSelf, true))),
            ),
            eq(doses.status, "taken"),
          ),
        );
      return rows.flatMap(({ takenAt, ...dose }): TakenDose[] =>
        takenAt === null ? [] : [{ ...dose, takenAt }],
      );
    },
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
