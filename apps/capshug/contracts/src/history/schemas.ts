import { z } from "zod";
import { personQuerySchema } from "../people/schemas.ts";
import { versionSchema } from "@quintal/api/contracts";
import { doseSchema } from "../doses/schemas.ts";
import { amount, instant, localDate, refillSchema, timestamp } from "../medicines/schemas.ts";
import { limits } from "../medicines/values.pure.ts";

export const historyQuerySchema = personQuerySchema.extend({
  date: localDate.describe("The day to show, on the person's wall calendar."),
});

export const historySchema = z.object({
  date: localDate,
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine."),
  doses: z
    .array(doseSchema)
    .describe(
      "Every dose due on the day in any state, archived medicines included, by due time. An as-needed dose is on the day it was taken.",
    ),
  refills: z.array(refillSchema).describe("The refills bought on the day, by purchase time."),
});

export const medicineActivitySchema = z.object({
  doses: z
    .array(doseSchema)
    .max(limits.recentActivity)
    .describe(
      "The latest doses taken, skipped or missed, newest due first. Doses still to come or not yet missed are left out.",
    ),
  refills: z
    .array(refillSchema)
    .max(limits.recentActivity)
    .describe(
      "The latest refills, newest purchase first. Opening counts, corrections and doses taken are left out.",
    ),
  pauses: z
    .array(z.object({ startsAt: instant, endsAt: instant }))
    .max(limits.recentActivity)
    .describe(
      "The latest pauses that have ended, newest first. The time an archived medicine spent archived counts as one once it's restored.",
    ),
});

const editedDoseStatuses = ["taken", "skipped", "missed"] as const;

export const editDoseSchema = z.object({
  version: versionSchema.describe(
    "The version the edit was made on; a stale one answers 409 dose_changed.",
  ),
  status: z
    .enum(editedDoseStatuses)
    .optional()
    .describe(
      "Missed only for a scheduled dose whose missed time has passed. An as-needed dose stays taken; delete it instead.",
    ),
  takenAt: timestamp
    .optional()
    .describe(
      "When it was taken, only for a dose that ends up taken. Turning a dose taken without it uses its due time. A time ahead of the server's clock counts as now. An as-needed dose moves to the day it was taken.",
    ),
  amount: amount.optional(),
});

export type History = z.infer<typeof historySchema>;
export type MedicineActivity = z.infer<typeof medicineActivitySchema>;
export type EditDose = z.input<typeof editDoseSchema>;
export type EditedDoseStatus = (typeof editedDoseStatuses)[number];
