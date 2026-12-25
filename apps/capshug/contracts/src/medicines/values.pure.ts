import type { Medicine } from "./schemas.ts";

export const medicineForms = [
  "capsule",
  "pill",
  "liquid",
  "injection",
  "inhaler",
  "patch",
  "suppository",
  "drops",
  "spray",
  "cream",
  "powder",
] as const;
export const doseUnits = ["count", "ml", "puff", "drop", "spray", "g", "iu"] as const;

export type MedicineForm = (typeof medicineForms)[number];
export type DoseUnit = (typeof doseUnits)[number];

export const unitsForForm = {
  capsule: ["count"],
  pill: ["count"],
  liquid: ["ml"],
  injection: ["count", "iu"],
  inhaler: ["puff"],
  patch: ["count"],
  suppository: ["count"],
  drops: ["drop"],
  spray: ["spray"],
  cream: ["g"],
  powder: ["g"],
} as const satisfies Record<MedicineForm, readonly [DoseUnit, ...DoseUnit[]]>;

export function unitFits(form: MedicineForm, unit: DoseUnit) {
  return (unitsForForm[form] as readonly DoseUnit[]).includes(unit);
}

export function unitForForm(form: MedicineForm, kept?: DoseUnit): DoseUnit {
  return kept !== undefined && unitFits(form, kept) ? kept : unitsForForm[form][0];
}

export const stockUnits = [
  "capsule",
  "pill",
  "injection",
  "patch",
  "suppository",
  "unit",
  "ml",
  "g",
  "puff",
  "drop",
  "spray",
  "iu",
] as const;

export function stockUnitOf({ form, unit }: Pick<Medicine, "form" | "unit">): StockUnit {
  if (unit !== "count") return unit;
  return stockUnits.find((counted) => counted === form) ?? "unit";
}

export const medicineColors = [
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "sky",
  "blue",
  "violet",
  "pink",
  "stone",
] as const;
export const medicineStatuses = ["active", "paused", "archived"] as const;
export const alertKinds = ["notification", "critical", "alarm"] as const;
export const createdVia = ["manual", "photo", "text", "voice"] as const;
export const scheduleKinds = ["times", "interval", "after_last", "as_needed"] as const;
export const repeatUnits = ["day", "week", "month", "year"] as const;
export const stockMovementKinds = ["refill", "dose", "adjust"] as const;
export const doseStatuses = ["pending", "taken", "skipped", "missed"] as const;
export const doseSources = ["schedule", "as_needed"] as const;

export type StockUnit = (typeof stockUnits)[number];
export type MedicineColor = (typeof medicineColors)[number];
export type MedicineStatus = (typeof medicineStatuses)[number];
export type AlertKind = (typeof alertKinds)[number];
export type CreatedVia = (typeof createdVia)[number];
export type ScheduleKind = (typeof scheduleKinds)[number];
export type RepeatUnit = (typeof repeatUnits)[number];
export type StockMovementKind = (typeof stockMovementKinds)[number];
export type DoseStatus = (typeof doseStatuses)[number];
export type DoseSource = (typeof doseSources)[number];

export const limits = {
  nameLength: 120,
  personNameLength: 40,
  peoplePerAccount: 5,
  strengthLength: 60,
  ingredientLength: 120,
  catalogCodeLength: 64,
  notesLength: 2_000,
  labelLength: 60,
  medicinesPerAccount: 500,
  schedulesPerMedicine: 10,
  timesPerSchedule: 24,
  amount: 1_000,
  stock: 100_000,
  lowStockDays: 90,
  every: { day: 365, week: 52, month: 24, year: 10 },
  everyHours: 168,
  cycleDays: 365,
  priceCents: 100_000_000,
  dosesPerAction: 50,
  courseDays: 365,
  importedDoses: 20_000,
  importedRefills: 5_000,
  importedBadges: 100,
  draftTextLength: 1_000,
  draftPhotoBytes: 5_000_000,
  draftsPerRequest: 10,
  aiDraftsPerMonth: 100,
  alarmsPerDevice: 500,
  recentActivity: 7,
} as const;

export const newMedicineDefaults = {
  color: "blue",
  alert: "notification",
  lowStockDays: 7,
  createdVia: "manual",
} as const satisfies {
  color: MedicineColor;
  alert: AlertKind;
  lowStockDays: number;
  createdVia: CreatedVia;
};

export const scheduleErrorCodes = [
  "schedule_times_repeat",
  "schedule_weekdays_need_weeks",
  "schedule_cycle_needs_every_day",
  "schedule_every_too_large",
  "schedule_ids_repeat",
  "schedule_starts_after_course_end",
] as const;

export type ScheduleErrorCode = (typeof scheduleErrorCodes)[number];

export const medicineErrorCodes = [
  "invalid_input",
  "too_many_searches",
  "time_zone_required",
  "person_not_found",
  "person_limit_reached",
  "medicine_not_found",
  "medicine_limit_reached",
  "medicine_changed",
  "medicine_archived",
  "id_taken",
  "course_end_needs_stock",
  "pause_end_passed",
  "medicine_paused",
  "medicine_finished",
  "medicine_not_as_needed",
  "dose_not_found",
  "dose_changed",
  "refill_not_found",
  "device_not_found",
  "chapter_not_found",
  "month_not_found",
  ...scheduleErrorCodes,
] as const;

export type MedicineErrorCode = (typeof medicineErrorCodes)[number];

type ListedMedicine = Pick<Medicine, "id" | "name" | "status" | "finished" | "nextDoseAt">;

export function compareNames(one: string, other: string) {
  return one.localeCompare(other, undefined, { sensitivity: "base" });
}

function listGroup(medicine: ListedMedicine) {
  if (medicine.status === "archived") return 4;
  if (medicine.nextDoseAt !== null) return 0;
  if (medicine.finished) return 3;
  if (medicine.status === "paused") return 2;
  return 1;
}

export function inListOrder<Listed extends ListedMedicine>(medicines: readonly Listed[]): Listed[] {
  return [...medicines].sort(
    (a, b) =>
      listGroup(a) - listGroup(b) ||
      (a.nextDoseAt ?? "").localeCompare(b.nextDoseAt ?? "") ||
      compareNames(a.name, b.name) ||
      a.id.localeCompare(b.id),
  );
}
