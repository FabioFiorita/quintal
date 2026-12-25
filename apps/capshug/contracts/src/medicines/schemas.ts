import { z } from "zod";
import { deviceIdSchema, spacedTextSchema, versionSchema } from "@quintal/api/contracts";
import { aiErrorCodes, aiResetsAtSchema } from "@quintal/ai/contracts";
import { accountErrorCodes } from "@quintal/auth/contracts";
import { subscriptionErrorCodes } from "@quintal/subscriptions/contracts";
import {
  alertKinds,
  createdVia,
  doseUnits,
  limits,
  medicineColors,
  medicineErrorCodes,
  medicineForms,
  medicineStatuses,
  repeatUnits,
  toThousandths,
  unitFits,
  type DoseUnit,
  type MedicineErrorCode,
  type MedicineForm,
  type ScheduleErrorCode,
} from "./values.pure.ts";

export const timeZoneHeader = "time-zone";

export type ApiErrorCode =
  | MedicineErrorCode
  | (typeof accountErrorCodes)[number]
  | (typeof subscriptionErrorCodes)[number]
  | (typeof aiErrorCodes)[number];

export const apiErrorSchema = z.object({
  error: z.enum([
    ...medicineErrorCodes,
    ...accountErrorCodes,
    ...subscriptionErrorCodes,
    ...aiErrorCodes,
  ]),
  resetsAt: aiResetsAtSchema
    .optional()
    .describe("Sent with ai_limit_reached: when the monthly AI allowance starts over."),
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export const timeZoneSchema = z
  .string()
  .max(64)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  })
  .describe("An IANA time zone, such as America/Sao_Paulo.");

export const personTimeZoneSchema = z.object({
  timeZone: timeZoneSchema.describe(
    "The phone's time zone. Doses not yet due follow it: an 08:00 dose becomes 08:00 there.",
  ),
});
export type PersonTimeZone = z.infer<typeof personTimeZoneSchema>;

export const text = (max: number) => spacedTextSchema.min(1).max(max);
const optionalText = (max: number) => text(max).nullable().optional();
export const instant = z.iso.datetime();
export const timestamp = z.iso
  .datetime({ offset: true })
  .overwrite((value) => (Number.isNaN(Date.parse(value)) ? value : new Date(value).toISOString()))
  .describe("Any offset; stored and answered in UTC.");
export const localDate = z.iso.date().describe("A day on the person's wall calendar, YYYY-MM-DD.");
export const wallTime = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  .describe("A time on the person's wall clock, HH:MM, kept through daylight-saving changes.");
export const localDue = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  .describe("The due date and time on the person's wall clock, YYYY-MM-DDTHH:MM.");
export const amount = z.number().overwrite(toThousandths).positive().max(limits.amount);
export const stockCount = z.number().overwrite(toThousandths).min(0).max(limits.stock);
const stockAdded = z.number().overwrite(toThousandths).positive().max(limits.stock);
const boxSize = stockAdded
  .nullable()
  .describe(
    "How many come in a full box, in the medicine's unit: the pack the bubbles and the level count from, and the quantity a refill offers. Null when unknown.",
  );

const doseTimeSchema = z.object({ time: wallTime, amount });

const scheduleBase = {
  id: deviceIdSchema.describe(
    "Stays the same through edits. An edit to the timing or amounts closes the current revision and starts a new one, so past doses keep theirs.",
  ),
  startsOn: localDate.describe("The first day, and the anchor every repeat counts from."),
  label: optionalText(limits.labelLength).describe('Such as "with breakfast".'),
};

export const cycleSchema = z.object({
  onDays: z.int().min(1).max(limits.cycleDays),
  offDays: z.int().min(1).max(limits.cycleDays),
});

const timesSchedule = z.object({
  ...scheduleBase,
  kind: z.literal("times"),
  times: z
    .array(doseTimeSchema)
    .min(1)
    .max(limits.timesPerSchedule)
    .describe("Every time on a day the schedule falls on, each with its own amount."),
  every: z.int().min(1).describe("Repeat every N units; 1 is every day, week, month or year."),
  unit: z.enum(repeatUnits),
  weekdays: z
    .array(z.int().min(1).max(7))
    .min(1)
    .max(7)
    .nullable()
    .optional()
    .describe(
      "ISO weekdays, 1 is Monday. Only with weekly repeats; null repeats on the start's weekday.",
    ),
  cycle: cycleSchema
    .nullable()
    .optional()
    .describe("Days on, then days off, repeating from the start. Only with every day."),
});

const firstDose = doseTimeSchema.describe("The first dose on the start day.");

const intervalSchedule = z.object({
  ...scheduleBase,
  kind: z.literal("interval"),
  everyHours: z.int().min(1).max(limits.everyHours),
  first: firstDose,
});

const afterLastSchedule = z.object({
  ...scheduleBase,
  kind: z.literal("after_last"),
  everyHours: z
    .int()
    .min(1)
    .max(limits.everyHours)
    .describe("Hours from the last dose taken to the next one."),
  first: firstDose,
});

const asNeededSchedule = z.object({ ...scheduleBase, kind: z.literal("as_needed") });

const scheduleInputSchema = z.discriminatedUnion("kind", [
  timesSchedule,
  intervalSchedule,
  afterLastSchedule,
  asNeededSchedule,
]);

export type ScheduleInput = z.input<typeof scheduleInputSchema>;

function scheduleRuleBroken(
  schedule: z.output<typeof scheduleInputSchema>,
): ScheduleErrorCode | null {
  if (schedule.kind !== "times") return null;
  const times = schedule.times.map(({ time }) => time);
  if (new Set(times).size !== times.length) return "schedule_times_repeat";
  if (schedule.every > limits.every[schedule.unit]) return "schedule_every_too_large";
  if (schedule.weekdays && schedule.unit !== "week") return "schedule_weekdays_need_weeks";
  if (schedule.cycle && (schedule.unit !== "day" || schedule.every !== 1)) {
    return "schedule_cycle_needs_every_day";
  }
  return null;
}

export const scheduleListSchema = z
  .array(scheduleInputSchema)
  .min(1)
  .max(limits.schedulesPerMedicine)
  .superRefine((list, context) => {
    const ids = list.map(({ id }) => id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: "custom", message: "schedule_ids_repeat" });
    }
    for (const schedule of list) {
      const broken = scheduleRuleBroken(schedule);
      if (broken) context.addIssue({ code: "custom", message: broken });
    }
  })
  .describe(
    "A rule set no schedule can follow answers 400 with its code, such as schedule_weekdays_need_weeks.",
  );

export const medicineFields = {
  name: text(limits.nameLength),
  activeIngredient: optionalText(limits.ingredientLength),
  strength: optionalText(limits.strengthLength).describe('As written on the box, such as "50 mg".'),
  form: z.enum(medicineForms),
  unit: z
    .enum(doseUnits)
    .describe(
      "Each form allows its own units, the first being the default: mL for liquids, puffs, drops, sprays, g for creams and powders, a count or insulin units (iu) for injections, a count for the rest. A unit the form doesn't allow answers 400.",
    ),
  color: z.enum(medicineColors),
  notes: z.string().max(limits.notesLength),
  alert: z.enum(alertKinds),
  lowStockDays: z
    .int()
    .min(0)
    .max(limits.lowStockDays)
    .describe("The pack turns amber with fewer days of stock left than this."),
  catalogCode: optionalText(limits.catalogCodeLength),
};

const unitFitsForm = ({ form, unit }: { form?: MedicineForm; unit?: DoseUnit }) =>
  form === undefined || unit === undefined || unitFits(form, unit);

const courseEnd = {
  courseEndsAt: timestamp
    .nullable()
    .optional()
    .describe("No doses after this moment; null for no end date."),
  courseEndsAtStock: stockCount
    .nullable()
    .optional()
    .describe("The course ends when the stock comes down to this; needs a counted stock."),
};

export const createMedicineSchema = z
  .object({
    id: deviceIdSchema.describe("Sending the same create twice returns the medicine made first."),
    personId: z
      .uuid()
      .optional()
      .describe("Who takes it. Left out, the medicine is the account holder's."),
    ...medicineFields,
    unit: medicineFields.unit.optional(),
    color: medicineFields.color.optional(),
    notes: medicineFields.notes.optional(),
    alert: medicineFields.alert.optional(),
    lowStockDays: medicineFields.lowStockDays.optional(),
    stock: stockCount
      .nullable()
      .optional()
      .describe(
        "How many there are now. Left out or null means the stock isn't counted, rather than 0.",
      ),
    boxSize: boxSize
      .optional()
      .describe(
        "How many come in a full box. Left out or null, a counted stock above 0 becomes the box size.",
      ),
    ...courseEnd,
    createdVia: z.enum(createdVia).optional(),
    schedules: scheduleListSchema,
  })
  .refine(unitFitsForm);

export const updateMedicineSchema = z
  .object({
    version: versionSchema.describe(
      "The version the edit was made on; a stale one answers 409 medicine_changed.",
    ),
    personId: z
      .uuid()
      .optional()
      .describe(
        "Moves the medicine to another person of the account, with its doses, stock and refills. Doses not yet due keep their wall-clock time in that person's time zone.",
      ),
    name: medicineFields.name.optional(),
    activeIngredient: medicineFields.activeIngredient,
    strength: medicineFields.strength,
    form: medicineFields.form.optional(),
    unit: medicineFields.unit
      .optional()
      .describe(
        "Left out, the unit stays when the form still allows it and becomes the form's default otherwise. Checked against the stored form when the form is left out.",
      ),
    color: medicineFields.color.optional(),
    notes: medicineFields.notes.optional(),
    alert: medicineFields.alert.optional(),
    lowStockDays: medicineFields.lowStockDays.optional(),
    catalogCode: medicineFields.catalogCode,
    boxSize: boxSize.optional(),
    schedules: scheduleListSchema
      .optional()
      .describe(
        "The whole set. A schedule left out ends now; a changed time, repeat or amount starts a new revision; a new id starts a new schedule.",
      ),
  })
  .refine(unitFitsForm);

const courseEndValues = z.object({
  courseEndsAt: timestamp.nullable(),
  courseEndsAtStock: stockCount.nullable(),
});

export const courseEndSchema = courseEndValues.extend({ expected: courseEndValues.optional() });

export const pauseMedicineSchema = z.object({
  until: timestamp
    .nullable()
    .describe("When the medicine resumes on its own; null pauses until Resume."),
});

export const refillPrice = {
  priceCents: z.int().min(0).max(limits.priceCents).nullable().optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable()
    .optional()
    .describe("ISO 4217, such as BRL; required with a price."),
};

const pricePaired = (refill: { priceCents?: number | null; currency?: string | null }) =>
  (refill.priceCents == null) === (refill.currency == null);

export const stockMovementInputSchema = z.discriminatedUnion("kind", [
  z
    .object({
      id: deviceIdSchema.describe("Sending the same refill twice records it once."),
      kind: z.literal("refill"),
      quantity: stockAdded,
      ...refillPrice,
      occurredAt: timestamp.optional().describe("The purchase date; defaults to now."),
    })
    .refine(pricePaired),
  z.object({
    id: deviceIdSchema.describe("Sending the same correction twice records it once."),
    kind: z.literal("adjust"),
    expectedStock: z.number().nullable().optional(),
    count: stockCount.describe("How many there actually are; the server records the difference."),
    occurredAt: timestamp.optional(),
  }),
]);

export const refillSchema = z.object({
  id: z.uuid(),
  medicineId: z.uuid(),
  quantity: z.number(),
  priceCents: z.int().nullable(),
  currency: z.string().nullable(),
  occurredAt: instant.describe("The purchase date."),
});

export const editRefillSchema = z
  .object({
    quantity: stockAdded.optional(),
    expectedQuantity: z.number().optional(),
    ...refillPrice,
    occurredAt: timestamp.optional(),
  })
  .refine(
    (refill) =>
      (refill.priceCents === undefined) === (refill.currency === undefined) && pricePaired(refill),
  )
  .describe(
    "Only the fields sent change. A price and its currency are sent together; null for both clears the price.",
  );

export const scheduleSchema = z.discriminatedUnion("kind", [
  timesSchedule.extend({
    weekdays: z.array(z.int().min(1).max(7)).nullable(),
    cycle: cycleSchema.nullable(),
    label: z.string().nullable(),
    effectiveFrom: instant,
  }),
  intervalSchedule.extend({ label: z.string().nullable(), effectiveFrom: instant }),
  afterLastSchedule.extend({ label: z.string().nullable(), effectiveFrom: instant }),
  asNeededSchedule.extend({ label: z.string().nullable(), effectiveFrom: instant }),
]);

const pauseSchema = z.object({ startsAt: instant, endsAt: instant.nullable() });

export const medicineSchema = z.object({
  id: z.uuid(),
  personId: z.uuid(),
  name: z.string(),
  activeIngredient: z.string().nullable(),
  strength: z.string().nullable(),
  form: z.enum(medicineForms),
  unit: z.enum(doseUnits),
  color: z.enum(medicineColors),
  notes: z.string(),
  status: z.enum(medicineStatuses).describe("A timed pause whose end has passed reads as active."),
  pause: pauseSchema.nullable().describe("The pause in force, if any."),
  alert: z.enum(alertKinds),
  lowStockDays: z.int(),
  stock: z.number().nullable().describe("The total of the stock record; null when not counted."),
  boxSize: z
    .number()
    .nullable()
    .describe(
      "How many come in a full box: the pack the bubbles and the level count from. Set when the medicine is added or edited; when counting starts without one, the stock it starts with. Null when unknown.",
    ),
  lastPrice: z
    .object({ priceCents: z.int(), currency: z.string() })
    .nullable()
    .describe("The price of the latest refill that had one, offered on the next refill."),
  courseEndsAt: instant.nullable(),
  courseEndsAtStock: z.number().nullable(),
  finished: z.boolean().describe("The course end date passed or the stock reached its end amount."),
  nextDoseAt: instant
    .nullable()
    .describe("The next scheduled dose; null when paused, finished, archived or only as needed."),
  catalogCode: z.string().nullable(),
  createdVia: z.enum(createdVia),
  version: versionSchema.describe("Goes up with each edit; pauses, archiving and stock leave it."),
  schedules: z
    .array(scheduleSchema)
    .max(limits.schedulesPerMedicine)
    .describe("The current revisions."),
  createdAt: instant,
  updatedAt: instant,
});

export const medicinesSchema = z
  .array(medicineSchema)
  .max(limits.medicinesPerAccount)
  .describe(
    "By next dose; then as-needed, paused and finished medicines, each by name; archived ones last, by name.",
  );

export const medicineInfoSchema = z
  .object({
    activeIngredient: z.string().nullable(),
    catalogCode: z.string().nullable(),
    leafletUrl: z
      .url()
      .nullable()
      .describe(
        "The medicine's official leaflet in Anvisa's public search; null for RxTerms, unlinked medicines or an unavailable catalog.",
      ),
  })
  .describe("Where to learn about the medicine from official sources. It carries no advice.");

export const catalogRegionSchema = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .optional()
  .describe(
    "Device country (ISO 3166-1 alpha-2). BR uses Anvisa, US uses RxTerms. Other regions have no catalog. Omitted means BR for older clients.",
  );

export const catalogSearchSchema = z.object({
  region: catalogRegionSchema,
  name: z
    .string()
    .max(limits.nameLength)
    .describe(
      "What has been typed of the medicine's name so far. Case, accents and extra spaces don't matter, and fewer than two letters suggest nothing.",
    ),
});

const catalogMedicineSchema = z.object({
  name: z.string().max(limits.nameLength),
  activeIngredient: z.string().min(1).max(limits.ingredientLength).nullable(),
  catalogCode: z.string().max(limits.catalogCodeLength),
});

export const catalogMedicinesSchema = z
  .object({ medicines: z.array(catalogMedicineSchema) })
  .describe(
    "Medicines in the selected region's catalog whose names start with what was typed, then those holding a word that starts with each typed word, one per name, each group in alphabetical order. Empty when none match or the catalog can't be reached.",
  );

export type Schedule = z.infer<typeof scheduleSchema>;
export type Medicine = z.infer<typeof medicineSchema>;
export type Medicines = z.infer<typeof medicinesSchema>;
export type MedicineInfo = z.infer<typeof medicineInfoSchema>;
export type CatalogSearch = z.input<typeof catalogSearchSchema>;
export type CatalogMedicine = z.infer<typeof catalogMedicineSchema>;
export type CatalogMedicines = z.infer<typeof catalogMedicinesSchema>;
export type CreateMedicine = z.input<typeof createMedicineSchema>;
export type UpdateMedicine = z.input<typeof updateMedicineSchema>;
export type CourseEnd = z.input<typeof courseEndSchema>;
export type PauseMedicine = z.input<typeof pauseMedicineSchema>;
export type StockMovementInput = z.input<typeof stockMovementInputSchema>;
export type Refill = z.infer<typeof refillSchema>;
export type EditRefill = z.input<typeof editRefillSchema>;
