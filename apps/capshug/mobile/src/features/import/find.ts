import {
  canImportNow,
  oldStores,
  type FoundOldData,
  type OldMoveFlags,
} from "@quintal/import/client";
import type { OldAppData, OldDatabaseFile } from "@quintal/import/device";
import type { LegacyImportPayload } from "@capshug/contracts";
import { cleanOldCapshug, type OldCapshugSummary } from "./clean.ts";

export const oldCapshugDatabase = "SQLiteData.db";

export const oldCapshugFile: OldDatabaseFile = {
  name: oldCapshugDatabase,
  tables: {
    medications: [
      "id",
      "created_at",
      "name",
      "form",
      "strength",
      "notes",
      "color",
      "remaining_quantity",
      "schedule_type",
      "treatment_ends_on",
      "treatment_ends_at_quantity",
      "status",
      "paused_until",
      "delivery",
    ],
    schedule_plans: [
      "id",
      "medication_id",
      "starts_at",
      "frequency",
      "dosage",
      "label",
      "effective_from",
      "ends_at",
    ],
    ingestions: [
      "id",
      "medication_id",
      "schedule_plan_id",
      "created_at",
      "scheduled_date",
      "ingested_date",
      "dosage",
      "status",
      "legacy",
    ],
    refills: ["id", "medication_id", "created_at", "date", "price", "quantity"],
    earned_achievements: ["kind", "created_at", "earned_at"],
  },
};

export const oldCapshugFlags: OldMoveFlags = {
  moved: "has_completed_legacy_migration",
  offered: "has_seen_legacy_migration_prompt",
};

export type FoundOldCapshug = FoundOldData<LegacyImportPayload, OldCapshugSummary>;

export async function findOldCapshug(
  data: OldAppData,
  options: Parameters<typeof cleanOldCapshug>[1],
): Promise<FoundOldCapshug> {
  const files = await data.read([oldCapshugFile]);
  const database = files[oldCapshugDatabase];
  if (!database) return { kind: "none" };
  const { payload, summary, report } = cleanOldCapshug(
    {
      medications: database.medications ?? [],
      plans: database.schedule_plans ?? [],
      ingestions: database.ingestions ?? [],
      refills: database.refills ?? [],
      achievements: database.earned_achievements ?? [],
    },
    options,
  );
  const stores = oldStores(await data.settings(Object.values(oldCapshugFlags)), oldCapshugFlags);
  if (!canImportNow(stores)) return { kind: "waiting", stores, summary };
  if (summary.medicines === 0 && report.leftBehind === 0) return { kind: "none" };
  return { kind: "ready", payload, summary, report };
}
