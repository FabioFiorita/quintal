import type { LegacyImportPlan } from "@capshug/contracts";
import { awardReachedBadges, type AchievementsContext } from "../features/achievements/domain.ts";
import { importLegacy, type ImportsContext } from "../features/imports/domain.ts";
import { unlockReachedChapters, type RhythmContext } from "../features/rhythm/domain.ts";

export type ImportHistoryContext = ImportsContext & AchievementsContext & RhythmContext;

export async function importHistory(context: ImportHistoryContext, plan: LegacyImportPlan) {
  const result = await importLegacy(context, plan);
  if (result.alreadyImported) return result;
  await awardReachedBadges(context, true);
  await unlockReachedChapters(context);
  return result;
}
