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
import {
  alertKinds,
  createdVia,
  doseUnits,
  medicineColors,
  medicineForms,
  medicineStatuses,
  repeatUnits,
  scheduleKinds,
  stockMovementKinds,
} from "@capshug/contracts";
import { user } from "@quintal/auth/server";
import type { ScheduleRevision } from "./domain.ts";

const planNow = "1970-01-01T00:00:00.000Z";

export const people = sqliteTable(
  "people",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    accountId: text("account_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text().notNull(),
    isSelf: integer("is_self", { mode: "boolean" }).notNull(),
    timeZone: text("time_zone").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    nextPlanAt: text("next_plan_at").notNull().default(planNow),
    nextDailyNoticeAt: text("next_daily_notice_at").notNull().default(planNow),
    lowStockAlerts: integer("low_stock_alerts", { mode: "boolean" }).notNull().default(true),
    nextMonthSummaryAt: text("next_month_summary_at").notNull().default(planNow),
    progressNotifications: integer("progress_notifications", { mode: "boolean" })
      .notNull()
      .default(true),
  },
  (table) => [
    index("people_account").on(table.accountId),
    index("people_next_plan").on(table.nextPlanAt),
    index("people_next_daily_notice").on(table.nextDailyNoticeAt),
    index("people_next_month_summary").on(table.nextMonthSummaryAt),
    uniqueIndex("people_one_self")
      .on(table.accountId)
      .where(sql`${table.isSelf} = 1`),
  ],
);

export const medicines = sqliteTable(
  "medicines",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    name: text().notNull(),
    activeIngredient: text("active_ingredient"),
    strength: text(),
    form: text({ enum: medicineForms }).notNull(),
    unit: text({ enum: doseUnits }).notNull(),
    color: text({ enum: medicineColors }).notNull(),
    notes: text().notNull(),
    status: text({ enum: medicineStatuses }).notNull(),
    alert: text({ enum: alertKinds }).notNull(),
    lowStockDays: integer("low_stock_days").notNull(),
    countsStock: integer("counts_stock", { mode: "boolean" }).notNull(),
    courseEndsAt: text("course_ends_at"),
    courseEndsAtStock: real("course_ends_at_stock"),
    catalogCode: text("catalog_code"),
    createdVia: text("created_via", { enum: createdVia }).notNull(),
    version: integer().notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    boxSize: real("box_size"),
  },
  (table) => [
    index("medicines_person").on(table.personId),
    check("medicines_status", sql`${table.status} in ('active', 'paused', 'archived')`),
  ],
);

export const schedules = sqliteTable(
  "schedules",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    seriesId: text("series_id").notNull(),
    medicineId: text("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    kind: text({ enum: scheduleKinds }).notNull(),
    times: text({ mode: "json" }).$type<{ time: string; amount: number }[]>().notNull(),
    everyN: integer("every_n"),
    everyUnit: text("every_unit", { enum: ["hour", ...repeatUnits] }),
    weekdays: text({ mode: "json" }).$type<number[]>(),
    cycleOn: integer("cycle_on"),
    cycleOff: integer("cycle_off"),
    startsOn: text("starts_on").notNull(),
    label: text(),
    effectiveFrom: text("effective_from").notNull(),
    effectiveUntil: text("effective_until"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("schedules_medicine").on(table.medicineId, table.effectiveUntil),
    uniqueIndex("schedules_one_current")
      .on(table.seriesId)
      .where(sql`${table.effectiveUntil} is null`),
  ],
);

export const pauses = sqliteTable(
  "pauses",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    medicineId: text("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    startsAt: text("starts_at").notNull(),
    endsAt: text("ends_at"),
  },
  (table) => [index("pauses_medicine").on(table.medicineId, table.startsAt)],
);

export const stockMovements = sqliteTable(
  "stock_movements",
  {
    sequence: integer().primaryKey(),
    id: text().notNull().unique(),
    medicineId: text("medicine_id")
      .notNull()
      .references(() => medicines.id, { onDelete: "cascade" }),
    kind: text({ enum: stockMovementKinds }).notNull(),
    quantity: real().notNull(),
    doseId: text("dose_id").unique(),
    priceCents: integer("price_cents"),
    currency: text(),
    occurredAt: text("occurred_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("stock_movements_medicine").on(table.medicineId, table.occurredAt),
    check(
      "stock_movements_price",
      sql`(${table.priceCents} is null) = (${table.currency} is null)`,
    ),
  ],
);

export const refillColumns = {
  id: stockMovements.id,
  medicineId: stockMovements.medicineId,
  quantity: stockMovements.quantity,
  priceCents: stockMovements.priceCents,
  currency: stockMovements.currency,
  occurredAt: stockMovements.occurredAt,
};

export const medicineColumns = {
  id: medicines.id,
  personId: medicines.personId,
  name: medicines.name,
  activeIngredient: medicines.activeIngredient,
  strength: medicines.strength,
  form: medicines.form,
  unit: medicines.unit,
  color: medicines.color,
  notes: medicines.notes,
  status: medicines.status,
  alert: medicines.alert,
  lowStockDays: medicines.lowStockDays,
  countsStock: medicines.countsStock,
  boxSize: medicines.boxSize,
  courseEndsAt: medicines.courseEndsAt,
  courseEndsAtStock: medicines.courseEndsAtStock,
  catalogCode: medicines.catalogCode,
  createdVia: medicines.createdVia,
  version: medicines.version,
  createdAt: medicines.createdAt,
  updatedAt: medicines.updatedAt,
};

type ScheduleValues = typeof schedules.$inferInsert;

export function scheduleValues(medicineId: string, revision: ScheduleRevision): ScheduleValues {
  const { rule } = revision;
  const base = {
    id: revision.id,
    seriesId: revision.seriesId,
    medicineId,
    kind: rule.kind,
    startsOn: rule.startsOn,
    label: revision.label,
    effectiveFrom: revision.effectiveFrom,
    effectiveUntil: revision.effectiveUntil,
    createdAt: revision.effectiveFrom,
  };
  switch (rule.kind) {
    case "times":
      return {
        ...base,
        times: rule.times,
        everyN: rule.every,
        everyUnit: rule.unit,
        weekdays: rule.weekdays,
        cycleOn: rule.cycle?.onDays ?? null,
        cycleOff: rule.cycle?.offDays ?? null,
      };
    case "interval":
    case "after_last":
      return { ...base, times: [rule.first], everyN: rule.everyHours, everyUnit: "hour" };
    case "as_needed":
      return { ...base, times: [] };
  }
}
