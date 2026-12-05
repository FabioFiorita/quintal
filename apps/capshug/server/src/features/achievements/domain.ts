import type { DoseChanges, DosesContext } from "../doses/domain.ts";
import type { DoseRecord } from "../doses/plan.pure.ts";
import { localDateOf } from "../medicines/occurrences.pure.ts";
import { streakDays } from "../reports/domain.ts";
import {
  achievementsOf,
  badgesReached,
  type AchievementCounts,
  type Achievements,
  type BadgeTarget,
  type EarnedBadge,
} from "./achievements.pure.ts";

export type TakenDose = Pick<DoseRecord, "source" | "dueAt"> & { takenAt: string };

export interface AchievementStore<Badge extends string> {
  takenDoses(accountId: string): Promise<TakenDose[]>;
  earned(accountId: string): Promise<EarnedBadge<Badge>[]>;
  award(accountId: string, badges: Badge[], earnedAt: string): Promise<void>;
}

export interface AchievementsContext<Badge extends string> extends DosesContext {
  achievements: AchievementStore<Badge>;
  badgeTargets: readonly BadgeTarget<Badge>[];
}

async function countsOf<Badge extends string>(
  context: AchievementsContext<Badge>,
): Promise<AchievementCounts> {
  const now = context.now();
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return { onTimeTotal: 0, onTimeStreak: 0, takenTotal: 0 };
  const scope = { timeZone: person.timeZone, medicineId: undefined, now };
  const [taken, onTimeStreak] = await Promise.all([
    context.achievements.takenDoses(context.accountId),
    streakDays(context, scope, localDateOf(now, person.timeZone)),
  ]);
  const onTime = taken.filter(
    (dose) => dose.source === "schedule" && context.rules.doseTiming(dose, dose.takenAt) !== "late",
  );
  return { onTimeTotal: onTime.length, onTimeStreak, takenTotal: taken.length };
}

export async function readAchievements<Badge extends string>(
  context: AchievementsContext<Badge>,
): Promise<Achievements<Badge>> {
  const [counts, earned] = await Promise.all([
    countsOf(context),
    context.achievements.earned(context.accountId),
  ]);
  return achievementsOf(context.badgeTargets, counts, earned);
}

export async function awardAchievements<Badge extends string>(
  context: AchievementsContext<Badge>,
  changes: DoseChanges,
) {
  if (!changes.doses.some(({ status }) => status === "taken")) return;
  const reached = badgesReached(context.badgeTargets, await countsOf(context));
  if (reached.length > 0) {
    await context.achievements.award(context.accountId, reached, context.now());
  }
}
