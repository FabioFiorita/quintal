import { z } from "zod";
import { cutBetweenCharacters, spaced, toThousandths } from "@quintal/api/contracts/rules";
import { aiImageSchema } from "@quintal/ai/contracts";
import { spacedTextSchema } from "@quintal/api/contracts";
import { catalogRegionSchema, cycleSchema, wallTime } from "../medicines/schemas.ts";
import {
  doseUnits,
  limits,
  medicineForms,
  repeatUnits,
  unitForForm,
  type DoseUnit,
  type MedicineForm,
} from "../medicines/values.pure.ts";

const base64Length = (bytes: number) => Math.ceil(bytes / 3) * 4;

const medicineReadSchema = z.object({
  name: z
    .string()
    .nullable()
    .describe("The medicine's name as written, without the strength. Null if unreadable."),
  strength: z
    .string()
    .nullable()
    .describe(
      'The strength as written, such as "50 mg" or "500 mg/5 mL". Null if not given or cut short.',
    ),
  form: z
    .string()
    .nullable()
    .describe(`Exactly one of: ${medicineForms.join(", ")}. Tablets are pill. Null if unsure.`),
  unit: z
    .string()
    .nullable()
    .describe(
      `What one dose is counted in, exactly one of: ${doseUnits.join(", ")}. count is for capsules, pills, patches, suppositories and injections; iu is insulin units. Null if unsure.`,
    ),
  amount: z
    .number()
    .nullable()
    .describe("How many units one dose takes, such as 1 tablet or 10 mL. Null if not given."),
  times: z
    .array(
      z.object({
        written: z
          .string()
          .describe(
            'The words that state the hour, copied, such as "às 8h", "10pm" or "meio-dia".',
          ),
        time: z.string().describe("That hour as HH:MM on a 24-hour clock."),
      }),
    )
    .describe(
      'The hours stated for the doses. Empty when no hour is stated, as in "pela manhã" or "after breakfast".',
    ),
  asNeeded: z
    .boolean()
    .describe('True for "se necessário", "quando tiver dor" or "only when needed".'),
  repeats: z
    .object({
      every: z.number().describe("2 for every 2 days. 1 for every week or for certain weekdays."),
      unit: z.string().describe(`Exactly one of: ${repeatUnits.join(", ")}.`),
      weekdays: z
        .array(z.number())
        .describe("The weekdays given, 1 for Monday to 7 for Sunday. Empty if none."),
      daysOn: z.number().nullable().describe("Days taking it before a break. Null if no break."),
      daysOff: z.number().nullable().describe("Days of the break. Null if no break."),
    })
    .nullable()
    .describe("How often, only when it isn't every day. Null for every day or when not given."),
  everyHours: z
    .number()
    .nullable()
    .describe('Hours between doses for "every N hours" with no clock times. Null otherwise.'),
  courseDays: z
    .number()
    .nullable()
    .describe("For how many days to take it. Null if no end is given."),
  boxSize: z
    .number()
    .nullable()
    .describe(
      'How many come in a full box, in the dose unit, as the box says, such as 30 for "30 comprimidos" or 100 for "100 mL". Null if not given.',
    ),
  stock: z
    .number()
    .nullable()
    .describe(
      "How many the person says they have now, in the dose unit. Null if they don't say it or count boxes or blister packs.",
    ),
  notes: z
    .string()
    .nullable()
    .describe(
      'Other directions in the same words and language as the source, such as "em jejum" or "after meals". Null if none.',
    ),
});

export const medicineReadingSchema = z.object({
  medicines: z.array(medicineReadSchema).describe("One entry per medicine named. Empty if none."),
});

export const messageReadingSchema = z.object({
  medicines: z
    .array(
      medicineReadSchema.extend({
        changes: z
          .number()
          .nullable()
          .describe("The number of the medicine so far that this entry changes. Null if it's new."),
      }),
    )
    .describe("One entry per medicine the message adds or changes. Empty if none."),
  removed: z
    .array(z.number())
    .describe("The numbers of the medicines so far the person no longer wants. Usually empty."),
  healthQuestion: z
    .boolean()
    .describe(
      "True when the person asks for advice about health or a medicine, or says someone feels unwell or took too much.",
    ),
});

export type MedicineReading = z.infer<typeof medicineReadingSchema>;
export type MessageReading = z.infer<typeof messageReadingSchema>;

const missing = "Null when the AI couldn't read it; the person fills it in before saving.";

const repeatsSchema = z.object({
  every: z.int().min(1),
  unit: z.enum(repeatUnits),
  weekdays: z
    .array(z.int().min(1).max(7))
    .describe("ISO weekdays, 1 is Monday. Empty when none was read or the unit isn't a week."),
  cycle: cycleSchema.nullable().describe("Days on and days off, only for every day."),
});

const readFields = z.object({
  name: z.string().max(limits.nameLength).nullable().describe(missing),
  strength: z.string().max(limits.strengthLength).nullable().describe(missing),
  form: z.enum(medicineForms).nullable().describe(missing),
  unit: z
    .enum(doseUnits)
    .nullable()
    .describe("Always one the form allows. Null only when neither the form nor the unit was read."),
  amount: z
    .number()
    .positive()
    .max(limits.amount)
    .nullable()
    .describe(`Per dose, in the unit. ${missing}`),
  times: z
    .array(wallTime)
    .max(limits.timesPerSchedule)
    .describe("Sorted, without repeats. Empty when the AI read no times."),
  asNeeded: z.boolean().describe("True for a medicine taken only when needed."),
  repeats: repeatsSchema
    .nullable()
    .describe("How often, when the person said it isn't every day; null otherwise."),
  everyHours: z
    .int()
    .min(1)
    .max(limits.everyHours)
    .nullable()
    .describe('Hours between doses for "every N hours" without clock times.'),
  courseDays: z
    .int()
    .min(1)
    .max(limits.courseDays)
    .nullable()
    .describe("How many days the course lasts; null for no end."),
  boxSize: z
    .number()
    .positive()
    .max(limits.stock)
    .nullable()
    .describe(`How many come in a full box, in the unit. ${missing}`),
  stock: z
    .number()
    .nonnegative()
    .max(limits.stock)
    .nullable()
    .describe("How many the person said they have now, in the unit; null when they didn't."),
  notes: z.string().max(limits.notesLength).nullable(),
});

const medicineDraftSchema = readFields
  .extend({
    activeIngredient: z
      .string()
      .max(limits.ingredientLength)
      .nullable()
      .describe(
        "From the medicine catalog when the name and strength match an entry; null otherwise.",
      ),
    catalogCode: z
      .string()
      .max(limits.catalogCodeLength)
      .nullable()
      .describe(
        "The catalog entry the name and strength matched, sent along when creating the medicine.",
      ),
    changes: z
      .int()
      .min(1)
      .nullable()
      .describe("The number, from 1, of the medicine in soFar this changes; null for a new one."),
  })
  .describe("What the AI read for one medicine. Nothing is saved until the person creates it.");

export const medicineDraftsSchema = z.object({
  drafts: z
    .array(medicineDraftSchema)
    .max(limits.draftsPerRequest)
    .describe("One per medicine the AI found; empty when it found none."),
  removed: z
    .array(z.int().min(1))
    .describe("The numbers, from 1, of the medicines in soFar the person took back."),
  healthQuestion: z
    .boolean()
    .describe(
      "The person asked for health advice, which is never answered: the app points them to a doctor or pharmacist.",
    ),
});

const askedAbout = ["name", "weekdays", "times", "amount", "stock"] as const;

export type AskedAbout = (typeof askedAbout)[number];

export const draftMedicinesSchema = z
  .union([
    z.strictObject({
      region: catalogRegionSchema,
      text: spacedTextSchema
        .min(1)
        .max(limits.draftTextLength)
        .describe(
          'A typed or spoken sentence, such as "Losartana 50 mg, 1 comprimido às 8h e às 20h".',
        ),
      soFar: z
        .array(readFields)
        .max(limits.draftsPerRequest)
        .optional()
        .describe("The medicines this conversation has put together and nobody saved yet."),
      asked: z
        .strictObject({ medicine: z.int().min(1), about: z.enum(askedAbout) })
        .optional()
        .describe("What the app had just asked, and about which medicine in soFar, from 1."),
    }),
    z.strictObject({
      region: catalogRegionSchema,
      photo: aiImageSchema
        .extend({ data: aiImageSchema.shape.data.max(base64Length(limits.draftPhotoBytes)) })
        .describe("A photo of a medicine box or a prescription, up to 5 MB."),
    }),
  ])
  .describe(
    "A message or a photo counts against the account's monthly AI allowance unless the model fails.",
  );

export type DraftMedicines = z.input<typeof draftMedicinesSchema>;
export type MedicineDraft = z.infer<typeof medicineDraftSchema>;
export type MedicineSoFar = z.infer<typeof readFields>;
export type MedicineRepeats = z.infer<typeof repeatsSchema>;
export type MedicineDrafts = z.infer<typeof medicineDraftsSchema>;

type MedicineRead = MedicineReading["medicines"][number] & { changes?: number | null };

function cleanText(value: string | null, max: number) {
  return cutBetweenCharacters(spaced(value ?? ""), max).trim() || null;
}

function oneOf<Option extends string>(options: readonly Option[], value: string | null) {
  const key = value?.trim().toLowerCase();
  return options.find((option) => option === key) ?? null;
}

function wholeUpTo(value: number | null, max: number) {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= max ? value : null;
}

const statesAnHour =
  /\d|meio[- ]dia|meia[- ]noite|noon|midnight|\b(?:uma|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;

const howOften = /\d+\s*(?:\/|em)\s*\d+|\b(?:cada|every)\s+\S+/gi;

function clockTime({ written, time }: MedicineRead["times"][number]) {
  const match = /^(\d{1,2})[:h](\d{2})$/i.exec(time.trim());
  if (!match || !statesAnHour.test(written.replace(howOften, ""))) return null;
  const hours = Number(match[1]);
  return hours < 24 && Number(match[2]) < 60
    ? `${String(hours).padStart(2, "0")}:${match[2]}`
    : null;
}

function unitOf(form: MedicineForm | null, unit: DoseUnit | null) {
  return form === null ? unit : unitForForm(form, unit ?? undefined);
}

function repeatsOf(read: MedicineRead["repeats"]): MedicineRepeats | null {
  const unit = oneOf(repeatUnits, read?.unit ?? null);
  if (read === null || unit === null) return null;
  const every = wholeUpTo(read.every, limits.every[unit]) ?? 1;
  const daily = unit === "day" && every === 1;
  const onDays = wholeUpTo(read.daysOn, limits.cycleDays);
  const offDays = wholeUpTo(read.daysOff, limits.cycleDays);
  const cycle = daily && onDays !== null && offDays !== null ? { onDays, offDays } : null;
  if (daily && cycle === null) return null;
  const weekdays = unit === "week" ? read.weekdays.filter((day) => wholeUpTo(day, 7)) : [];
  return { every, unit, weekdays: [...new Set(weekdays)].sort((a, b) => a - b), cycle };
}

function quantityUpTo(value: number | null, max: number) {
  return value !== null && value > 0 && value <= max ? toThousandths(value) : null;
}

function draftOf(read: MedicineRead): MedicineDraft {
  const form = oneOf(medicineForms, read.form);
  const times = read.times.map(clockTime).filter((time) => time !== null);
  return {
    name: cleanText(read.name, limits.nameLength),
    strength: cleanText(read.strength, limits.strengthLength),
    form,
    unit: unitOf(form, oneOf(doseUnits, read.unit)),
    amount: quantityUpTo(read.amount, limits.amount),
    times: [...new Set(times)].sort().slice(0, limits.timesPerSchedule),
    asNeeded: read.asNeeded,
    repeats: repeatsOf(read.repeats),
    everyHours: wholeUpTo(read.everyHours, limits.everyHours),
    courseDays: wholeUpTo(read.courseDays, limits.courseDays),
    boxSize: quantityUpTo(read.boxSize, limits.stock),
    stock: read.stock === 0 ? 0 : quantityUpTo(read.stock, limits.stock),
    notes: cleanText(read.notes, limits.notesLength),
    activeIngredient: null,
    catalogCode: null,
    changes: read.changes ?? null,
  };
}

const readAnything = (draft: MedicineDraft) =>
  draft.name !== null ||
  draft.strength !== null ||
  draft.form !== null ||
  draft.amount !== null ||
  draft.times.length > 0 ||
  draft.everyHours !== null;

export function draftsFromReading(reading: MedicineReading | MessageReading, soFar = 0) {
  const known = (number: number) => wholeUpTo(number, soFar) !== null;
  const cutShort = ({ strength }: MedicineRead) =>
    !("removed" in reading) && /^\d+$/.test(strength?.trim() ?? "");
  const drafts = reading.medicines
    .map((read) => draftOf(cutShort(read) ? { ...read, strength: null } : read))
    .map((draft) =>
      draft.changes !== null && known(draft.changes) ? draft : { ...draft, changes: null },
    )
    .filter((draft) => draft.changes !== null || readAnything(draft))
    .slice(0, limits.draftsPerRequest);
  return {
    drafts,
    removed: "removed" in reading ? reading.removed.filter(known) : [],
    healthQuestion: "healthQuestion" in reading && reading.healthQuestion,
  } satisfies MedicineDrafts;
}
