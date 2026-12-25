import type { Achievements, Badge, DoseChanges, EarnedBadge } from "@capshug/contracts";
import type { DosesContext } from "../doses/domain.ts";
import { localDateOf } from "../medicines/occurrences.pure.ts";
import {
  doseScope,
  streakDays,
  takenOutcome,
  withImportedDays,
  type TakenDose,
} from "../reports/domain.ts";
import { achievementsOf, badgesReached, type AchievementCounts } from "./achievements.pure.ts";

export interface AchievementStore {
  takenDoses(accountId: string): Promise<TakenDose[]>;
  earned(accountId: string): Promise<EarnedBadge[]>;
  award(accountId: string, badges: Badge[], earnedAt: string): Promise<void>;
}

export interface AchievementsContext extends DosesContext {
  achievements: AchievementStore;
}

async function countsOf(
  context: AchievementsContext,
  importedDays: boolean,
): Promise<AchievementCounts> {
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return { onTimeTotal: 0, onTimeStreak: 0, takenTotal: 0 };
  const counted = await doseScope(context, person.timeZone, person.id);
  const scope = importedDays ? withImportedDays(counted) : counted;
  const [taken, onTimeStreak] = await Promise.all([
    context.achievements.takenDoses(context.accountId),
    streakDays(context, scope, localDateOf(scope.now, scope.timeZone)),
  ]);
  const onTime = taken.filter((dose) => takenOutcome(dose) === "onTime");
  return { onTimeTotal: onTime.length, onTimeStreak, takenTotal: taken.length };
}

export async function readAchievements(context: AchievementsContext): Promise<Achievements> {
  const [counts, earned] = await Promise.all([
    countsOf(context, false),
    context.achievements.earned(context.accountId),
  ]);
  return achievementsOf(counts, earned);
}

export async function awardAchievements(context: AchievementsContext, changes: DoseChanges) {
  if (!changes.doses.some(({ status }) => status === "taken")) return;
  await awardReachedBadges(context);
}

export async function awardReachedBadges(context: AchievementsContext, importedDays = false) {
  const reached = badgesReached(await countsOf(context, importedDays));
  if (reached.length > 0) {
    await context.achievements.award(context.accountId, reached, context.now());
  }
}
