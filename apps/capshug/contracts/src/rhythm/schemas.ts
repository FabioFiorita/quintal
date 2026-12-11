import { z } from "zod";
import { localDate, medicineColors } from "../medicines/schemas.ts";

export const dayCompleteness = ["all", "some", "none", "nothingDue"] as const;

export type DayCompleteness = (typeof dayCompleteness)[number];

const count = z.int().min(0);
const percent = z.int().min(0).max(100);

export const rhythmDaySchema = z.object({
  date: localDate,
  due: count.describe(
    "Scheduled doses due that day that have settled: taken, skipped or missed. As-needed doses and doses still pending are left out.",
  ),
  taken: count.describe("Of those, the ones taken, on time or late."),
  completeness: z
    .enum(dayCompleteness)
    .describe(
      "all: every settled dose was taken; some: part of them; none: none of them; nothingDue: nothing settled that day.",
    ),
});

export const rhythmMedicineSchema = z.object({
  medicineId: z.uuid(),
  name: z.string(),
  color: z.enum(medicineColors),
  onTimePercent: percent.describe("This month's settled scheduled doses taken on time, rounded."),
  difference: z
    .int()
    .min(-100)
    .max(100)
    .nullable()
    .describe(
      "This month's on-time share minus last month's over the same days, in percentage points; null when those days of last month had fewer than 10 settled doses of the medicine.",
    ),
});

const span = z.object({ fromDate: localDate, toDate: localDate });

export const rhythmSchema = z.object({
  today: localDate.describe("Today on the person's wall calendar."),
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine, when days follow UTC."),
  streak: z.object({
    current: count.describe(
      "The on-time streak achievements count: days in a row up to today with every settled scheduled dose taken on time. A late, missed or skipped dose ends it; a day with nothing settled neither counts nor ends it. Counts back at most 366 days.",
    ),
    longest: count.describe(
      "The longest run of such days since the first dose, never shorter than the current one.",
    ),
  }),
  onTimePercent: percent
    .nullable()
    .describe(
      "Settled scheduled doses since the first dose taken on time, rounded; null before any settled.",
    ),
  takenTotal: count.describe("Doses taken since the first dose, late and as-needed ones included."),
  calendar: z.array(rhythmDaySchema).describe("The last 84 days, oldest first, ending today."),
  months: z.object({
    thisMonth: span.describe("The 1st of this month to today."),
    lastMonth: span.describe(
      "The same days of last month: its 1st to the same day number, or its last day when shorter.",
    ),
    byMedicine: z
      .array(rhythmMedicineSchema)
      .describe("Each medicine with settled scheduled doses this month, by name."),
  }),
});

export type RhythmDay = z.infer<typeof rhythmDaySchema>;
export type RhythmMedicine = z.infer<typeof rhythmMedicineSchema>;
export type Rhythm = z.infer<typeof rhythmSchema>;
