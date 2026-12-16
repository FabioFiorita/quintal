import {
  foundOldData,
  noOldDatabase,
  oldStores,
  type FoundOldData,
  type OldMoveFlags,
} from "@quintal/import/client";
import type { OldAppData, OldDatabaseFile } from "@quintal/import/device";
import type { V4ImportPayload } from "@tastik/contracts";
import appGroup from "../../../app-group.json" with { type: "json" };
import { cleanOldTastik, type OldTastikSummary } from "./clean.ts";

export const oldTastikDatabase = "SQLiteData.db";

export const oldTastikSyncFile =
  ".SQLiteData.metadata-iCloud.FabioFiorita.TastikCloudContainer.sqlite";

export const oldTastik3Store = "default.store";

const ownOwner = "__defaultOwner__";

export const oldTastikFiles: readonly OldDatabaseFile[] = [
  {
    name: oldTastikDatabase,
    tables: {
      lists: [
        "id",
        "name",
        "icon",
        "color",
        "type",
        "status",
        "sort_by",
        "sort_ascending",
        "show_completed",
        "hide_checkbox",
        "show_total",
        "updated_at",
        "created_at",
      ],
      list_tags: ["id", "list_id", "name"],
      items: [
        "id",
        "list_id",
        "name",
        "type",
        "completed",
        "value",
        "step",
        "status",
        "tag_id",
        "notes",
        "url",
        "updated_at",
        "created_at",
      ],
    },
  },
  {
    name: oldTastikSyncFile,
    tables: { sqlitedata_icloud_metadata: ["recordType", "recordPrimaryKey", "ownerName"] },
  },
  {
    name: oldTastik3Store,
    group: appGroup.id,
    tables: { ZTASK: ["Z_PK"], ZITEM: ["Z_PK"], ZTAG: ["Z_PK"] },
  },
];

export const oldTastikFlags: OldMoveFlags = {
  moved: "has_migrated_legacy_data",
  offered: "has_seen_legacy_migration_prompt",
};

export type FoundOldTastik = FoundOldData<V4ImportPayload, OldTastikSummary>;

export async function findOldTastik(
  data: OldAppData,
  options: { now: Date; untitled: { list: string; item: string } },
): Promise<FoundOldTastik> {
  const files = await data.read(oldTastikFiles);
  const database = files[oldTastikDatabase];
  const olderStoreHasData = Object.values(files[oldTastik3Store] ?? {}).some(
    (rows) => rows.length > 0,
  );
  if (!database) return noOldDatabase(olderStoreHasData);
  const sharedWithMe = new Set(
    (files[oldTastikSyncFile]?.sqlitedata_icloud_metadata ?? [])
      .filter((row) => row.recordType === "lists" && row.ownerName !== ownOwner)
      .map((row) => String(row.recordPrimaryKey)),
  );
  const { payload, summary, report } = cleanOldTastik(
    {
      lists: database.lists ?? [],
      listTags: database.list_tags ?? [],
      items: database.items ?? [],
      sharedWithMe,
    },
    options,
  );
  const stores = oldStores(
    await data.settings(Object.values(oldTastikFlags)),
    oldTastikFlags,
    olderStoreHasData,
  );
  return foundOldData(stores, {
    payload,
    summary,
    report,
    empty: summary.lists === 0 && report.leftBehind === 0,
    olderStoreHasData,
  });
}
