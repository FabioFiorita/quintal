import { z } from "zod";
import { badges, type Badge } from "../achievements/values.pure.ts";
import {
  amount,
  instant,
  medicineFields,
  refillPrice,
  scheduleListSchema,
  stockCount,
  timestamp,
  timeZoneSchema,
  type ScheduleInput,
} from "../medicines/schemas.ts";
import {
  limits,
  medicineStatuses,
  newMedicineDefaults,
  toThousandths,
  unitForForm,
  type AlertKind,
  type DoseUnit,
  type MedicineColor,
  type MedicineForm,
  type MedicineStatus,
} from "../medicines/values.pure.ts";

export const legacySourceVersions = ["4.x", "5.x"] as const;
const legacyDoseStatuses = ["taken", "skipped", "missed"] as const;

export type LegacySourceVersion = (typeof legacySourceVersions)[number];
export type LegacyDoseStatus = (typeof legacyDoseStatuses)[number];

const legacyCount = z
  .number()
  .overwrite(toThousandths)
  .min(-limits.stock)
  .max(limits.stock)
  .describe("The old app allowed counts below zero; the import stores them as 0.");

const legacyDoseSchema = z.object({
  scheduleId: z
    .uuid()
    .nullable()
    .describe(
      "The id of one of the medicine's schedules, or null for a dose taken as needed. A skipped or missed dose without a schedule is left out.",
    ),
  dueAt: timestamp.describe("When the dose was due; for an as-needed dose, when it was taken."),
  amount,
  status: z
    .enum(legacyDoseStatuses)
    .describe("A dose taken more than 30 minutes after its time reads as late."),
  takenAt: timestamp
    .nullable()
    .optional()
    .describe("When a taken dose was taken; left out, its due time. Ignored for other doses."),
});

const legacyRefillSchema = z.object({
  quantity: legacyCount.describe("How many were added; a refill of 0 or less is left out."),
  ...refillPrice,
  occurredAt: timestamp.describe("The purchase date."),
});

const legacyMedicineSchema = z
  .object({
    name: medicineFields.name,
    activeIngredient: medicineFields.activeIngredient,
    strength: medicineFields.strength,
    form: medicineFields.form,
    unit: medicineFields.unit
      .optional()
      .describe("A unit the form doesn't allow becomes the form's default."),
    color: medicineFields.color.optional(),
    notes: medicineFields.notes.optional(),
    alert: medicineFields.alert.optional(),
    lowStockDays: medicineFields.lowStockDays.optional(),
    catalogCode: medicineFields.catalogCode,
    status: z.enum(medicineStatuses),
    pausedUntil: timestamp
      .nullable()
      .optional()
      .describe(
        "For a paused medicine, when it resumes on its own; null pauses it until Resume. A time already passed imports it as active.",
      ),
    courseEndsAt: timestamp.nullable().optional(),
    courseEndsAtStock: stockCount
      .nullable()
      .optional()
      .describe("Dropped when the medicine doesn't count its stock."),
    stock: legacyCount
      .nullable()
      .optional()
      .describe(
        "The count the old app shows now, or null when it didn't count. Refills and taken doses are recorded so the stock adds up to it.",
      ),
    schedules: scheduleListSchema.describe(
      "The ids only link the doses to their schedule; the import gives every schedule a new id.",
    ),
    doses: z
      .array(legacyDoseSchema)
      .max(limits.importedDoses)
      .describe("Settled doses only: the server plans the doses still to come."),
    refills: z.array(legacyRefillSchema).max(limits.importedRefills),
    createdAt: timestamp,
  })
  .refine(
    (medicine) => {
      const scheduleIds = new Set(medicine.schedules.map(({ id }) => id));
      return medicine.doses.every(
        ({ scheduleId }) => scheduleId === null || scheduleIds.has(scheduleId),
      );
    },
    { error: "invalid_input", path: ["doses"] },
  );

export const legacyImportPayloadSchema = z
  .object({
    sourceVersion: z.enum(legacySourceVersions),
    timeZone: timeZoneSchema
      .optional()
      .describe("The phone's time zone. Required when the account has no medicines yet."),
    medicines: z
      .array(legacyMedicineSchema)
      .max(limits.medicinesPerAccount)
      .describe("Every medicine in the old app's database on the phone, archived ones included."),
    badges: z
      .array(z.object({ badge: z.enum(badges), earnedAt: timestamp }))
      .max(limits.importedBadges)
      .describe("The badges the old app awarded; a badge sent twice keeps its first date."),
  })
  .refine(
    (payload) =>
      payload.medicines.reduce((total, medicine) => total + medicine.doses.length, 0) <=
        limits.importedDoses &&
      payload.medicines.reduce((total, medicine) => total + medicine.refills.length, 0) <=
        limits.importedRefills,
    { error: "invalid_input", path: ["medicines"] },
  )
  .describe(
    `At most ${limits.importedDoses} doses and ${limits.importedRefills} refills in all; send the latest ones.`,
  );

const count = z.int().min(0);

const legacyImportReceiptSchema = z.object({
  importedAt: instant,
  sourceVersion: z.enum(legacySourceVersions),
  medicinesCount: count,
  schedulesCount: count,
  dosesCount: count,
  refillsCount: count,
  badgesCount: count,
});

export const legacyImportResultSchema = legacyImportReceiptSchema.extend({
  alreadyImported: z
    .boolean()
    .describe(
      "The account had already imported, so nothing was added and this is the first receipt.",
    ),
});

export const legacyImportStatusSchema = z.object({
  receipt: legacyImportReceiptSchema
    .nullable()
    .describe("The account's import, or null while the import is still on offer."),
});

export type LegacyImportPayload = z.input<typeof legacyImportPayloadSchema>;
export type LegacyImportReceipt = z.infer<typeof legacyImportReceiptSchema>;
export const basicMedicineLimit = 2;

export function hasImportedMedicines(
  receipt: Pick<LegacyImportReceipt, "medicinesCount"> | null | undefined,
) {
  return (receipt?.medicinesCount ?? 0) > 0;
}

export function hasBasicTracking(
  receipt: Pick<LegacyImportReceipt, "medicinesCount"> | null | undefined,
  nonArchived: number,
) {
  return hasImportedMedicines(receipt) && nonArchived <= basicMedicineLimit;
}

export type LegacyImportResult = z.infer<typeof legacyImportResultSchema>;
export type LegacyImportStatus = z.infer<typeof legacyImportStatusSchema>;

export interface LegacyDose {
  scheduleId: string | null;
  dueAt: string;
  amount: number;
  status: LegacyDoseStatus;
  takenAt: string | null;
}

export interface LegacyRefill {
  quantity: number;
  priceCents: number | null;
  currency: string | null;
  occurredAt: string;
}

export interface LegacyMedicine {
  name: string;
  activeIngredient: string | null;
  strength: string | null;
  form: MedicineForm;
  unit: DoseUnit;
  color: MedicineColor;
  notes: string;
  alert: AlertKind;
  lowStockDays: number;
  catalogCode: string | null;
  status: MedicineStatus;
  pausedUntil: string | null;
  courseEndsAt: string | null;
  courseEndsAtStock: number | null;
  stock: number | null;
  schedules: ScheduleInput[];
  doses: LegacyDose[];
  refills: LegacyRefill[];
  createdAt: string;
}

export interface LegacyImportPlan {
  sourceVersion: LegacySourceVersion;
  timeZone: string | undefined;
  medicines: LegacyMedicine[];
  badges: { badge: Badge; earnedAt: string }[];
}

type ParsedMedicine = z.output<typeof legacyMedicineSchema>;

function dosesOf(medicine: ParsedMedicine): LegacyDose[] {
  const seen = new Set<string>();
  const doses: LegacyDose[] = [];
  for (const dose of [...medicine.doses].sort((a, b) => a.dueAt.localeCompare(b.dueAt))) {
    if (dose.scheduleId === null && dose.status !== "taken") continue;
    const slot = `${dose.scheduleId}#${dose.dueAt}`;
    if (dose.scheduleId !== null && seen.has(slot)) continue;
    seen.add(slot);
    const takenAt = dose.status === "taken" ? (dose.takenAt ?? dose.dueAt) : null;
    doses.push({ ...dose, takenAt });
  }
  return doses;
}

function refillsOf(medicine: ParsedMedicine): LegacyRefill[] {
  return medicine.refills
    .filter(({ quantity }) => quantity > 0)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map(({ quantity, priceCents, currency, occurredAt }) => {
      const priced = priceCents != null && currency != null;
      return {
        quantity,
        priceCents: priced ? priceCents : null,
        currency: priced ? currency : null,
        occurredAt,
      };
    });
}

function earliestBadges(earned: LegacyImportPlan["badges"]) {
  const byBadge = new Map<Badge, string>();
  for (const { badge, earnedAt } of earned) {
    const known = byBadge.get(badge);
    if (known === undefined || earnedAt < known) byBadge.set(badge, earnedAt);
  }
  return [...byBadge]
    .map(([badge, earnedAt]) => ({ badge, earnedAt }))
    .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));
}

export function normalizeLegacyImport(
  payload: z.output<typeof legacyImportPayloadSchema>,
): LegacyImportPlan {
  const medicines = payload.medicines.map((medicine): LegacyMedicine => {
    const stock = medicine.stock == null ? null : Math.max(medicine.stock, 0);
    return {
      name: medicine.name,
      activeIngredient: medicine.activeIngredient ?? null,
      strength: medicine.strength ?? null,
      form: medicine.form,
      unit: unitForForm(medicine.form, medicine.unit),
      color: medicine.color ?? newMedicineDefaults.color,
      notes: medicine.notes ?? "",
      alert: medicine.alert ?? newMedicineDefaults.alert,
      lowStockDays: medicine.lowStockDays ?? newMedicineDefaults.lowStockDays,
      catalogCode: medicine.catalogCode ?? null,
      status: medicine.status,
      pausedUntil: medicine.status === "paused" ? (medicine.pausedUntil ?? null) : null,
      courseEndsAt: medicine.courseEndsAt ?? null,
      courseEndsAtStock: stock === null ? null : (medicine.courseEndsAtStock ?? null),
      stock,
      schedules: medicine.schedules,
      doses: dosesOf(medicine),
      refills: refillsOf(medicine),
      createdAt: medicine.createdAt,
    };
  });
  return {
    sourceVersion: payload.sourceVersion,
    timeZone: payload.timeZone,
    medicines,
    badges: earliestBadges(payload.badges),
  };
}
