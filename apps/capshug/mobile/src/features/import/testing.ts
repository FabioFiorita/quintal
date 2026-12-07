export const capshug500Schema = `
CREATE TABLE grdb_migrations (identifier TEXT NOT NULL PRIMARY KEY);
INSERT INTO grdb_migrations VALUES ('Create initial MeuMedicamento schema'), ('Add earned achievements');
CREATE TABLE "medications" (
  "id" TEXT PRIMARY KEY NOT NULL, "created_at" TEXT NOT NULL, "name" TEXT NOT NULL,
  "form" TEXT NOT NULL, "strength" TEXT, "notes" TEXT, "icon" TEXT NOT NULL,
  "color" INTEGER NOT NULL, "remaining_quantity" REAL NOT NULL, "schedule_type" TEXT NOT NULL,
  "treatment_ends_on" TEXT, "treatment_ends_at_quantity" REAL, "status" TEXT NOT NULL,
  "paused_until" TEXT, "delivery" TEXT NOT NULL
) STRICT;
CREATE TABLE "schedule_plans" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "medication_id" TEXT NOT NULL REFERENCES "medications"("id") ON DELETE CASCADE,
  "created_at" TEXT NOT NULL, "starts_at" TEXT NOT NULL, "frequency" TEXT NOT NULL,
  "dosage" REAL NOT NULL, "label" TEXT
) STRICT;
CREATE TABLE "ingestions" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "medication_id" TEXT NOT NULL REFERENCES "medications"("id") ON DELETE CASCADE,
  "schedule_plan_id" TEXT REFERENCES "schedule_plans"("id") ON DELETE SET NULL,
  "created_at" TEXT NOT NULL, "scheduled_date" TEXT, "ingested_date" TEXT,
  "dosage" REAL NOT NULL, "status" TEXT NOT NULL, "legacy" INTEGER NOT NULL DEFAULT 0,
  "legacy_outcome" TEXT
) STRICT;
CREATE TABLE "refills" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "medication_id" TEXT NOT NULL REFERENCES "medications"("id") ON DELETE CASCADE,
  "created_at" TEXT NOT NULL, "date" TEXT NOT NULL, "price" REAL,
  "quantity" REAL NOT NULL, "legacy" INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE "pause_events" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "medication_id" TEXT NOT NULL REFERENCES "medications"("id") ON DELETE CASCADE,
  "paused_at" TEXT NOT NULL, "ends_at" TEXT
) STRICT;
CREATE INDEX index_schedule_plans_on_medication_id ON schedule_plans(medication_id);
CREATE INDEX index_ingestions_on_medication_id ON ingestions(medication_id);
CREATE INDEX index_ingestions_on_schedule_plan_id ON ingestions(schedule_plan_id);
CREATE INDEX index_refills_on_medication_id ON refills(medication_id);
CREATE INDEX index_ingestions_on_scheduled_date ON ingestions(scheduled_date);
CREATE INDEX index_ingestions_on_ingested_date ON ingestions(ingested_date);
CREATE INDEX index_refills_on_date ON refills(date);
CREATE INDEX index_pause_events_on_medication_id ON pause_events(medication_id);

CREATE TABLE IF NOT EXISTS "earned_achievements" (
  "id" TEXT PRIMARY KEY NOT NULL, "kind" TEXT NOT NULL,
  "created_at" TEXT NOT NULL, "earned_at" TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS "index_earned_achievements_on_earned_at"
ON "earned_achievements"("earned_at");
`;

export const capshug501Schema = `
${capshug500Schema}
INSERT INTO grdb_migrations VALUES ('Preserve schedule revisions'), ('Add one-time missed dose repair cutoff');
ALTER TABLE schedule_plans ADD COLUMN effective_from TEXT;
ALTER TABLE schedule_plans ADD COLUMN ends_at TEXT;
ALTER TABLE schedule_plans ADD COLUMN schedule_type TEXT;
UPDATE schedule_plans SET schedule_type = (
  SELECT schedule_type FROM medications WHERE medications.id = schedule_plans.medication_id
);
ALTER TABLE medications ADD COLUMN missed_doses_ignored_before TEXT;
`;

export const capshug4StoreSchema = `
  CREATE TABLE "ZMEDICATION" ("Z_PK" INTEGER PRIMARY KEY, "ZNAME" VARCHAR);
  CREATE TABLE "ZHISTORIC" ("Z_PK" INTEGER PRIMARY KEY, "ZDATE" TIMESTAMP);
  CREATE TABLE "ZPRICERECORD" ("Z_PK" INTEGER PRIMARY KEY, "ZPRICE" FLOAT);
`;
