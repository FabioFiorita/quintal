export const tastik400Schema = `
  CREATE TABLE "lists" (
    "id" TEXT PRIMARY KEY NOT NULL ON CONFLICT REPLACE DEFAULT (uuid()),
    "name" TEXT NOT NULL DEFAULT '',
    "icon" TEXT,
    "color" INTEGER,
    "type" TEXT NOT NULL DEFAULT 'simple',
    "status" TEXT NOT NULL DEFAULT 'active',
    "sort_by" TEXT NOT NULL DEFAULT 'created_at',
    "sort_ascending" INTEGER NOT NULL DEFAULT 1,
    "show_completed" INTEGER NOT NULL DEFAULT 1,
    "hide_checkbox" INTEGER NOT NULL DEFAULT 0,
    "show_total" INTEGER NOT NULL DEFAULT 0,
    "updated_at" INTEGER,
    "created_at" INTEGER
  ) STRICT;
  CREATE TABLE "list_tags" (
    "id" TEXT PRIMARY KEY NOT NULL ON CONFLICT REPLACE DEFAULT (uuid()),
    "list_id" TEXT NOT NULL REFERENCES "lists"("id") ON DELETE CASCADE,
    "name" TEXT NOT NULL
  ) STRICT;
  CREATE TABLE "items" (
    "id" TEXT PRIMARY KEY NOT NULL ON CONFLICT REPLACE DEFAULT (uuid()),
    "list_id" TEXT NOT NULL REFERENCES "lists"("id") ON DELETE CASCADE,
    "name" TEXT NOT NULL DEFAULT '',
    "type" TEXT,
    "completed" INTEGER NOT NULL DEFAULT 0,
    "value" REAL NOT NULL DEFAULT 0,
    "step" REAL NOT NULL DEFAULT 1,
    "status" TEXT,
    "tag_id" TEXT,
    "notes" TEXT,
    "url" TEXT,
    "updated_at" INTEGER,
    "created_at" INTEGER
  ) STRICT;
  CREATE INDEX "idx_lists_status_name" ON "lists" ("status", "name");
  CREATE INDEX "idx_list_tags_list_id" ON "list_tags" ("list_id");
  CREATE INDEX "idx_items_list_created_at" ON "items" ("list_id", "created_at");
  CREATE TABLE grdb_migrations (identifier TEXT NOT NULL PRIMARY KEY);
  INSERT INTO grdb_migrations VALUES ('Create ''lists'', ''list_tags'', ''items'' tables');
  CREATE TRIGGER "sqlitedata_icloud_after_update_on_lists" AFTER UPDATE ON "lists"
  BEGIN SELECT sqlitedata_icloud_didUpdate(NEW."id"); END;
`;

export const tastik400SyncSchema = `
  CREATE TABLE "sqlitedata_icloud_metadata" (
    "recordPrimaryKey" TEXT NOT NULL,
    "recordType" TEXT NOT NULL,
    "recordName" TEXT NOT NULL AS ("recordPrimaryKey" || ':' || "recordType"),
    "zoneName" TEXT NOT NULL DEFAULT 'co.pointfree.SQLiteData.defaultZone',
    "ownerName" TEXT NOT NULL,
    "parentRecordPrimaryKey" TEXT,
    "parentRecordType" TEXT,
    "parentRecordName" TEXT AS ("parentRecordPrimaryKey" || ':' || "parentRecordType"),
    "lastKnownServerRecord" BLOB,
    "_lastKnownServerRecordAllFields" BLOB,
    "share" BLOB,
    "hasLastKnownServerRecord" INTEGER NOT NULL AS ("lastKnownServerRecord" IS NOT NULL),
    "isShared" INTEGER NOT NULL AS ("share" IS NOT NULL),
    "userModificationTime" INTEGER NOT NULL DEFAULT (sqlitedata_icloud_currentTime()),
    "_isDeleted" INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY ("recordPrimaryKey", "recordType"),
    UNIQUE ("recordName")
  ) STRICT;
`;

export const tastik3StoreSchema = `
  CREATE TABLE "ZTASK" ("Z_PK" INTEGER PRIMARY KEY, "ZTITLE" VARCHAR);
  CREATE TABLE "ZITEM" ("Z_PK" INTEGER PRIMARY KEY, "ZTITLE" VARCHAR);
  CREATE TABLE "ZTAG" ("Z_PK" INTEGER PRIMARY KEY, "ZTITLE" VARCHAR);
`;

export const oldTastikFunctions = {
  uuid: () => "00000000-0000-4000-8000-000000000000",
  sqlitedata_icloud_didUpdate: () => 0,
  sqlitedata_icloud_currentTime: () => 0,
};
