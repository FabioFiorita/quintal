import { z } from "zod";
import { personQuerySchema } from "../people/schemas.ts";
import { localDate, scheduleSchema } from "../medicines/schemas.ts";
import { doseUnits, medicineColors, medicineForms } from "../medicines/values.pure.ts";

export const reportPeriods = ["week", "month", "six_months", "year"] as const;
export const reportLanguages = ["en", "pt-BR"] as const;

export type ReportPeriod = (typeof reportPeriods)[number];
export type ReportLanguage = (typeof reportLanguages)[number];

export const reportQuerySchema = personQuerySchema.extend({
  period: z
    .enum(reportPeriods)
    .describe(
      "Each ends today on the person's wall calendar. A week is the last 7 days and a month the last 30, each by day; six months is the last 26 weeks, by week; a year is the last 12 calendar months, this one included, by month.",
    ),
  medicineId: z
    .uuid()
    .optional()
    .describe("Narrows every count to one medicine; one the account doesn't have answers 404."),
});

export const reportPdfQuerySchema = reportQuerySchema.extend({
  language: z.enum(reportLanguages).describe("The language the PDF is written in."),
});

const count = z.int().min(0);

const outcomeCounts = {
  onTime: count.describe(
    "Scheduled doses taken up to 30 minutes after their time, or taken early.",
  ),
  late: count.describe("Scheduled doses taken more than 30 minutes after their time."),
  missed: count.describe("Scheduled doses neither taken nor skipped once they count as missed."),
  skipped: count,
  asNeeded: count.describe(
    "Doses taken as needed. They have no due time, so they are in no other count and not in total.",
  ),
};

const reportOutcomesSchema = z.object({
  ...outcomeCounts,
  total: count.describe(
    "On time, late, missed and skipped together. Doses still pending or late but not yet missed are left out until they settle.",
  ),
  onTimePercent: z
    .int()
    .min(0)
    .max(100)
    .nullable()
    .describe("The share of total taken on time, rounded; null when total is 0."),
});

const reportMedicineSchema = reportOutcomesSchema.extend({
  medicineId: z.uuid(),
  name: z.string(),
  strength: z.string().nullable(),
  color: z.enum(medicineColors),
  form: z.enum(medicineForms),
  unit: z.enum(doseUnits),
  archived: z.boolean(),
  schedules: z.array(scheduleSchema).describe("The medicine's current schedules."),
});

const bucketDates = {
  startDate: localDate,
  endDate: localDate.describe("The bucket's last day, included."),
};

const reportBucketSchema = z.object({ ...bucketDates, ...outcomeCounts });

const reportSpendingSchema = z.object({
  currency: z.string().describe("ISO 4217; one entry per currency, never added to another."),
  totalCents: count,
  byMedicine: z
    .array(z.object({ medicineId: z.uuid(), totalCents: count }))
    .describe("Each medicine with a priced refill in this currency, by highest total."),
  timeline: z
    .array(z.object({ ...bucketDates, totalCents: count }))
    .describe("The same buckets as the report's timeline."),
});

export const reportSchema = z.object({
  period: z.enum(reportPeriods),
  medicineId: z.uuid().nullable(),
  fromDate: localDate,
  toDate: localDate.describe("Today on the person's wall calendar."),
  countsFrom: localDate
    .nullable()
    .describe(
      "For an account with doses imported from the old app, the day of the import, when the period starts before it: doses due earlier are in no count, because the old app never saved the missed ones. Otherwise null.",
    ),
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine, when days follow UTC."),
  outcomes: reportOutcomesSchema,
  streakDays: count.describe(
    "Days in a row up to today with every settled scheduled dose taken on time. A late, missed or skipped dose ends it; a day with nothing settled neither counts nor ends it. Counts back at most 366 days, whatever the period.",
  ),
  byMedicine: z
    .array(reportMedicineSchema)
    .describe(
      "Every medicine that isn't archived, and archived ones with doses or refills in the period, by name.",
    ),
  timeline: z
    .array(reportBucketSchema)
    .describe(
      "One bucket per day for a week or a month, per week for six months, per month for a year.",
    ),
  spending: z
    .array(reportSpendingSchema)
    .describe("Priced refills bought in the period, one entry per currency, by currency code."),
});

export type ReportQuery = z.input<typeof reportQuerySchema>;
export type ReportPdfQuery = z.input<typeof reportPdfQuerySchema>;
export type ReportOutcomes = z.infer<typeof reportOutcomesSchema>;
export type ReportMedicine = z.infer<typeof reportMedicineSchema>;
export type ReportBucket = z.infer<typeof reportBucketSchema>;
export type ReportSpending = z.infer<typeof reportSpendingSchema>;
export type Report = z.infer<typeof reportSchema>;
