import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { doseSources, doseStatuses } from "@capshug/contracts";
import { medicines, schedules } from "../medicines/tables.ts";

export const doses = sqliteTable(
  "doses",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    medicineId: text("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    scheduleId: text("schedule_id").references(() => schedules.id, { onDelete: "cascade" }),
    seriesId: text("series_id"),
    localDue: text("local_due").notNull(),
    dueAt: text("due_at").notNull(),
    amount: real().notNull(),
    status: text({ enum: doseStatuses }).notNull(),
    takenAt: text("taken_at"),
    source: text({ enum: doseSources }).notNull(),
    missedAfter: text("missed_after"),
    nextNotifyAt: text("next_notify_at"),
    snoozedUntil: text("snoozed_until"),
    version: integer().notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("doses_one_per_slot").on(table.seriesId, table.localDue),
    index("doses_medicine").on(table.medicineId, table.dueAt),
    index("doses_next_notify").on(table.nextNotifyAt),
    index("doses_missed_after")
      .on(table.missedAfter)
      .where(sql`${table.status} = 'pending'`),
    check("doses_status", sql`${table.status} in ('pending', 'taken', 'skipped', 'missed')`),
    check("doses_taken_at", sql`(${table.status} = 'taken') = (${table.takenAt} is not null)`),
    check(
      "doses_source",
      sql`(${table.source} = 'schedule' and ${table.scheduleId} is not null and ${table.seriesId} is not null and ${table.missedAfter} is not null) or (${table.source} = 'as_needed' and ${table.seriesId} is null and ${table.status} = 'taken')`,
    ),
  ],
);
