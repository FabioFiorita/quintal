import { z } from "zod";
import { aiImageSchema } from "@quintal/ai/contracts";
import { spacedTextSchema } from "@quintal/api/contracts";
import {
  catalogRegionSchema,
  doseUnits,
  limits,
  medicineForms,
  unitForForm,
  wallTime,
  type DoseUnit,
  type MedicineForm,
} from "../medicines/schemas.ts";

const base64Length = (bytes: number) => Math.ceil(bytes / 3) * 4;

export const medicineReadingSchema = z.object({
  medicines: z
    .array(
      z.object({
        name: z
          .string()
          .nullable()
          .describe("The medicine's name as written, without the strength. Null if unreadable."),
        strength: z
          .string()
          .nullable()
          .describe(
            'The strength as written, such as "50 mg" or "500 mg/5 mL". Null if not given.',
          ),
        form: z
          .string()
          .nullable()
          .describe(
            `Exactly one of: ${medicineForms.join(", ")}. Tablets are pill. Null if unsure.`,
          ),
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
          .array(z.string())
          .describe(
            "Each time of day a dose is taken, as HH:MM on a 24-hour clock. Empty if none.",
          ),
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
        notes: z
          .string()
          .nullable()
          .describe('Other directions as written, such as "em jejum". Null if none.'),
      }),
    )
    .describe("One entry per medicine named. Empty if none."),
});

export type MedicineReading = z.infer<typeof medicineReadingSchema>;

const missing = "Null when the AI couldn't read it; the person fills it in before saving.";

export const medicineDraftSchema = z
  .object({
    name: z.string().max(limits.nameLength).nullable().describe(missing),
    strength: z.string().max(limits.strengthLength).nullable().describe(missing),
    form: z.enum(medicineForms).nullable().describe(missing),
    unit: z
      .enum(doseUnits)
      .nullable()
      .describe(
        "Always one the form allows. Null only when neither the form nor the unit was read.",
      ),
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
    notes: z.string().max(limits.notesLength).nullable(),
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
  })
  .describe("What the AI read for one medicine. Nothing is saved until the person creates it.");

export const medicineDraftsSchema = z.object({
  drafts: z
    .array(medicineDraftSchema)
    .max(limits.draftsPerRequest)
    .describe("One per medicine the AI found; empty when it found none."),
});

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
    }),
    z.strictObject({
      region: catalogRegionSchema,
      photo: aiImageSchema
        .extend({ data: aiImageSchema.shape.data.max(base64Length(limits.draftPhotoBytes)) })
        .describe("A photo of a medicine box or a prescription, up to 5 MB."),
    }),
    z.strictObject({
      region: catalogRegionSchema,
      drafts: z
        .array(medicineDraftSchema.omit({ activeIngredient: true, catalogCode: true }))
        .min(1)
        .max(limits.draftsPerRequest)
        .describe(
          "What the phone's own AI read, already cleaned with draftsFromReading. The server only matches each against the medicine catalog.",
        ),
    }),
  ])
  .describe(
    "A sentence, a photo, or drafts the phone already read. A sentence or a photo counts against the account's monthly AI allowance unless the model fails; drafts never do.",
  );

export type DraftMedicines = z.input<typeof draftMedicinesSchema>;
export type MedicineDraft = z.infer<typeof medicineDraftSchema>;
export type MedicineDrafts = z.infer<typeof medicineDraftsSchema>;

type MedicineRead = MedicineReading["medicines"][number];

function cleanText(value: string | null, max: number) {
  const text = value?.trim().replace(/\s+/g, " ").slice(0, max).trim();
  return text ? text : null;
}

function oneOf<Option extends string>(options: readonly Option[], value: string | null) {
  const key = value?.trim().toLowerCase();
  return options.find((option) => option === key) ?? null;
}

function wholeUpTo(value: number | null, max: number) {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= max ? value : null;
}

function clockTime(value: string) {
  const match = /^(\d{1,2})[:h](\d{2})$/i.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  return hours < 24 && Number(match[2]) < 60
    ? `${String(hours).padStart(2, "0")}:${match[2]}`
    : null;
}

function unitOf(form: MedicineForm | null, unit: DoseUnit | null) {
  return form === null ? unit : unitForForm(form, unit ?? undefined);
}

function draftOf(read: MedicineRead): MedicineDraft {
  const form = oneOf(medicineForms, read.form);
  const amount =
    read.amount !== null && read.amount > 0 && read.amount <= limits.amount
      ? Math.round(read.amount * 1000) / 1000
      : null;
  const times = read.times.map(clockTime).filter((time) => time !== null);
  const boxSize =
    read.boxSize !== null && read.boxSize > 0 && read.boxSize <= limits.stock
      ? Math.round(read.boxSize * 1000) / 1000
      : null;
  return {
    name: cleanText(read.name, limits.nameLength),
    strength: cleanText(read.strength, limits.strengthLength),
    form,
    unit: unitOf(form, oneOf(doseUnits, read.unit)),
    amount,
    times: [...new Set(times)].sort().slice(0, limits.timesPerSchedule),
    everyHours: wholeUpTo(read.everyHours, limits.everyHours),
    courseDays: wholeUpTo(read.courseDays, limits.courseDays),
    boxSize,
    notes: cleanText(read.notes, limits.notesLength),
    activeIngredient: null,
    catalogCode: null,
  };
}

const readAnything = (draft: MedicineDraft) =>
  draft.name !== null ||
  draft.strength !== null ||
  draft.form !== null ||
  draft.amount !== null ||
  draft.times.length > 0 ||
  draft.everyHours !== null;

export function draftsFromReading(reading: MedicineReading): MedicineDrafts {
  return {
    drafts: reading.medicines.map(draftOf).filter(readAnything).slice(0, limits.draftsPerRequest),
  };
}
