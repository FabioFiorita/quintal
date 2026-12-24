import {
  medicineForms,
  unitFits,
  unitForForm,
  type CatalogMedicine,
  type CreatedVia,
  type DoseUnit,
  type MedicineDraft as ReadMedicine,
  type MedicineForm,
  type MedicineSoFar,
} from "@capshug/contracts";
import { writeNumber } from "@quintal/ui/numbers";
import { addDays } from "../../ui/dates.ts";
import {
  createInput,
  newMedicineDraft,
  withCatalogMatch,
  type NewMedicineDraft,
  type ScheduleDraft,
} from "../medicine-form/draft.ts";

export interface UnsavedMedicine {
  readonly key: string;
  readonly medicineId: string;
  readonly draft: NewMedicineDraft;
  readonly match: CatalogMedicine | null;
}

export interface ReviewedMedicine extends UnsavedMedicine {
  readonly open: boolean;
}

export interface Review {
  readonly via: CreatedVia;
  readonly medicines: readonly ReviewedMedicine[];
}

function formOf(form: MedicineForm | null, unit: DoseUnit | null): MedicineForm {
  if (form !== null) return form;
  if (unit === null || unitFits("pill", unit)) return "pill";
  return medicineForms.find((candidate) => unitFits(candidate, unit)) ?? "pill";
}

const everyDay = { every: 1, unit: "day", weekdays: [], cycle: null } as const;

export function scheduleOf(
  read: MedicineSoFar,
  blank: ScheduleDraft,
  newId: () => string,
  locale: string,
): ScheduleDraft {
  const amount = read.amount === null ? "" : writeNumber(read.amount, locale);
  const row = (time: string | null) => ({ key: newId(), time, amount });
  const times = read.times.length > 0 ? read.times.map(row) : [row(null)];
  if (read.asNeeded) return { ...blank, kind: "as_needed", times };
  if (read.everyHours !== null && read.times.length <= 1) {
    return { ...blank, kind: "interval", everyHours: String(read.everyHours), times };
  }
  const { every, unit, weekdays, cycle } = read.repeats ?? everyDay;
  return {
    ...blank,
    kind: "times",
    times,
    every: String(every),
    unit,
    weekdays,
    breaks: cycle !== null,
    daysOn: String(cycle?.onDays ?? blank.daysOn),
    daysOff: String(cycle?.offDays ?? blank.daysOff),
  };
}

export function lastDayOf(courseDays: number | null, today: string) {
  return courseDays === null ? null : addDays(today, courseDays - 1);
}

export function reviewedDraftOf(
  read: ReadMedicine,
  newId: () => string,
  today: string,
  locale: string,
): NewMedicineDraft {
  const blank = newMedicineDraft(newId(), newId(), today, locale);
  const form = formOf(read.form, read.unit);
  const stock = read.stock ?? read.boxSize;
  return {
    ...blank,
    name: read.name ?? "",
    form,
    unit: unitForForm(form, read.unit ?? undefined),
    strength: read.strength ?? "",
    boxSize: read.boxSize === null ? "" : writeNumber(read.boxSize, locale),
    stock: stock === null ? "" : writeNumber(stock, locale),
    notes: read.notes ?? "",
    schedules: blank.schedules.map((schedule) => scheduleOf(read, schedule, newId, locale)),
    courseEnd: { lastDay: lastDayOf(read.courseDays, today), stopAt: "" },
  };
}

export function catalogMatchOf(read: ReadMedicine): CatalogMedicine | null {
  return read.name === null || read.catalogCode === null
    ? null
    : { name: read.name, activeIngredient: read.activeIngredient, catalogCode: read.catalogCode };
}

export function reviewedInput(medicine: UnsavedMedicine, today: string) {
  const checked = createInput(medicine.draft, medicine.medicineId, today);
  return checked.ok
    ? { ok: true as const, input: withCatalogMatch(checked.input, medicine.match) }
    : checked;
}

export function startReview(
  read: readonly ReadMedicine[],
  via: CreatedVia,
  newId: () => string,
  today: string,
  locale: string,
): Review {
  const medicines = read.map((medicine) => {
    const draft = reviewedDraftOf(medicine, newId, today, locale);
    const medicineId = newId();
    const complete = createInput(draft, medicineId, today).ok;
    return {
      key: newId(),
      medicineId,
      draft,
      match: catalogMatchOf(medicine),
      open: read.length === 1 || !complete,
    };
  });
  return { via, medicines };
}
