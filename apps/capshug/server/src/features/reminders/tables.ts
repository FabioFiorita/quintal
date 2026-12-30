import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { devicePlatforms, pushKinds, type DoseVerb } from "@capshug/contracts";
import { locales } from "@quintal/i18n/locales";
import { user } from "@quintal/auth/server";
import { doses } from "../medicines/doses/tables.ts";

export const devices = sqliteTable(
  "devices",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    pushToken: text("push_token").notNull().unique(),
    platform: text({ enum: devicePlatforms }).notNull(),
    language: text({ enum: locales }).notNull(),
    criticalAlertsEnabled: integer("critical_alerts_enabled", { mode: "boolean" }).notNull(),
    disabledAt: text("disabled_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    reminderVerbs: text("reminder_verbs", { mode: "json" })
      .$type<DoseVerb[]>()
      .notNull()
      .default(sql`'["take"]'`),
  },
  (table) => [
    index("devices_account").on(table.accountId),
    check("devices_platform", sql`${table.platform} in ('ios', 'android')`),
  ],
);

export const deliveries = sqliteTable(
  "deliveries",
  {
    sequence: integer().primaryKey(),
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text({ enum: pushKinds }).notNull(),
    key: text().notNull(),
    createdAt: text("created_at").notNull(),
    ticket: text(),
  },
  (table) => [
    uniqueIndex("deliveries_once").on(table.deviceId, table.key),
    index("deliveries_account").on(table.accountId, table.kind),
    index("deliveries_created").on(table.createdAt),
  ],
);

export const alarmCoverage = sqliteTable(
  "alarm_coverage",
  {
    deviceId: text("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    doseId: text("dose_id")
      .notNull()
      .references(() => doses.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.deviceId, table.doseId] }),
    index("alarm_coverage_dose").on(table.doseId),
  ],
);
