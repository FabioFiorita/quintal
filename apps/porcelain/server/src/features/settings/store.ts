import type { ReviewSettings } from "@porcelain/contracts";
import { eq } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { reviewSettings } from "./tables.ts";

const untilChosen: ReviewSettings = {
  archiveAfterDays: 7,
  deleteAfterDays: null,
  archiveMerged: true,
};

export type SettingsService = ReturnType<typeof settingsService>;

export function settingsService(binding: AnyD1Database) {
  const db = drizzle(binding);
  return {
    async read(accountId: string): Promise<ReviewSettings> {
      const [chosen] = await db
        .select({
          archiveAfterDays: reviewSettings.archiveAfterDays,
          deleteAfterDays: reviewSettings.deleteAfterDays,
          archiveMerged: reviewSettings.archiveMerged,
        })
        .from(reviewSettings)
        .where(eq(reviewSettings.accountId, accountId));
      return chosen ?? untilChosen;
    },
    async save(accountId: string, settings: ReviewSettings) {
      await db
        .insert(reviewSettings)
        .values({ accountId, ...settings })
        .onConflictDoUpdate({ target: reviewSettings.accountId, set: settings });
    },
  };
}
