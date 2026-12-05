import {
  medicineForms,
  unitFits,
  unitForForm,
  type CreatedVia,
  type DoseUnit,
  type MedicineDraft as ReadMedicine,
  type MedicineForm,
} from "@capshug/contracts";
import { addDays } from "../../ui/dates.ts";
import {
  createInput,
  newMedicineDraft,
  type NewMedicineDraft,
  type ScheduleDraft,
} from "../medicine-form/draft.ts";
import { amountField } from "../medicines/amounts.ts";

export interface ReviewedMedicine {
  readonly key: string;
  readonly medicineId: string;
  readonly draft: NewMedicineDraft;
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

function scheduleOf(
  read: ReadMedicine,
  blank: ScheduleDraft,
  newId: () => string,
  locale: string,
): ScheduleDraft {
  const amount = read.amount === null ? "" : amountField(read.amount, locale);
  const row = (time: string | null) => ({ key: newId(), time, amount });
  const times = read.times.length > 0 ? read.times.map(row) : [row(null)];
  if (read.everyHours !== null && read.times.length <= 1) {
    return { ...blank, kind: "interval", everyHours: String(read.everyHours), times };
  }
  return { ...blank, kind: "times", times };
}

export function reviewedDraftOf(
  read: ReadMedicine,
  newId: () => string,
  today: string,
  locale: string,
): NewMedicineDraft {
  const blank = newMedicineDraft(newId(), newId(), today);
  const form = formOf(read.form, read.unit);
  return {
    ...blank,
    name: read.name ?? "",
    form,
    unit: unitForForm(form, read.unit ?? undefined),
    strength: read.strength ?? "",
    notes: read.notes ?? "",
    schedules: blank.schedules.map((schedule) => scheduleOf(read, schedule, newId, locale)),
    courseEnd: {
      lastDay: read.courseDays === null ? null : addDays(today, read.courseDays - 1),
      stopAt: "",
    },
  };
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
    return { key: newId(), medicineId, draft, open: read.length === 1 || !complete };
  });
  return { via, medicines };
}
