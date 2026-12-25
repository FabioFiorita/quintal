import {
  limits,
  unitForForm,
  type AskedAbout,
  type CreatedVia,
  type MedicineDraft as ReadMedicine,
  type MedicineDrafts,
  type MedicineForm,
  type MedicineSoFar,
} from "@capshug/contracts";
import { daysBetween } from "../../ui/dates.ts";
import { readNumber, writeNumber } from "../../ui/numbers.ts";
import type { NewMedicineDraft, ScheduleDraft } from "../medicine-form/draft.ts";
import {
  catalogMatchOf,
  lastDayOf,
  reviewedDraftOf,
  scheduleOf,
  type UnsavedMedicine,
} from "./drafts.ts";

export interface ChatMedicine extends UnsavedMedicine {
  readonly via: CreatedVia;
  readonly formKnown: boolean;
  readonly stockAsked: boolean;
}

export interface Question {
  readonly key: string;
  readonly number: number;
  readonly about: AskedAbout;
}

export interface Reading {
  readonly newId: () => string;
  readonly today: string;
  readonly locale: string;
}

function doseOf(amount: string, locale: string) {
  const read = readNumber(amount, locale);
  return read === null || read <= 0 || read > limits.amount ? null : read;
}

function missingFrom({ name, schedules, locale }: NewMedicineDraft): AskedAbout | undefined {
  if (name.trim() === "") return "name";
  const timed = schedules.filter(({ kind }) => kind !== "as_needed");
  if (
    timed.some(
      ({ kind, unit, weekdays }) => kind === "times" && unit === "week" && weekdays.length === 0,
    )
  ) {
    return "weekdays";
  }
  const doses = timed.flatMap(({ kind, times }) => (kind === "times" ? times : times.slice(0, 1)));
  if (doses.some(({ time }) => time === null)) return "times";
  return doses.some(({ amount }) => doseOf(amount, locale) === null) ? "amount" : undefined;
}

export function nextQuestion(medicines: readonly ChatMedicine[]): Question | undefined {
  for (const [index, { key, draft }] of medicines.entries()) {
    const about = missingFrom(draft);
    if (about !== undefined) return { key, number: index + 1, about };
  }
  const [only, ...others] = medicines;
  if (only === undefined || others.length > 0 || only.stockAsked) return undefined;
  return only.draft.stock.trim() === "" ? { key: only.key, number: 1, about: "stock" } : undefined;
}

function repeatsOf(schedule: ScheduleDraft): MedicineSoFar["repeats"] {
  const every = Number(schedule.every);
  if (schedule.kind !== "times") return null;
  if (schedule.unit === "day" && every === 1 && !schedule.breaks) return null;
  return {
    every,
    unit: schedule.unit,
    weekdays: schedule.unit === "week" ? [...schedule.weekdays].sort((a, b) => a - b) : [],
    cycle:
      schedule.unit === "day" && every === 1
        ? { onDays: Number(schedule.daysOn), offDays: Number(schedule.daysOff) }
        : null,
  };
}

export function soFarOf(draft: NewMedicineDraft, today: string): MedicineSoFar {
  const [schedule] = draft.schedules;
  const asNeeded = schedule?.kind === "as_needed";
  const hourly = schedule?.kind === "interval" || schedule?.kind === "after_last";
  const { lastDay } = draft.courseEnd;
  return {
    name: draft.name.trim() || null,
    strength: draft.strength.trim() || null,
    form: draft.form,
    unit: draft.unit,
    amount: doseOf(schedule?.times[0]?.amount ?? "", draft.locale),
    times: asNeeded
      ? []
      : (schedule?.times ?? [])
          .slice(0, hourly ? 1 : undefined)
          .flatMap(({ time }) => (time === null ? [] : [time]))
          .sort(),
    asNeeded,
    repeats: schedule === undefined ? null : repeatsOf(schedule),
    everyHours: hourly ? Number(schedule.everyHours) : null,
    courseDays: lastDay === null ? null : daysBetween(today, lastDay) + 1,
    boxSize: readNumber(draft.boxSize, draft.locale),
    stock: readNumber(draft.stock, draft.locale),
    notes: draft.notes.trim() || null,
  };
}

function newMedicine(
  read: ReadMedicine,
  via: CreatedVia,
  { newId, today, locale }: Reading,
): ChatMedicine {
  return {
    key: newId(),
    medicineId: newId(),
    draft: {
      ...reviewedDraftOf(read, newId, today, locale),
      stock: read.stock === null ? "" : writeNumber(read.stock, locale),
    },
    match: catalogMatchOf(read),
    via,
    formKnown: read.form !== null || (read.unit !== null && read.unit !== "count"),
    stockAsked: false,
  };
}

function rescheduled(
  schedule: ScheduleDraft,
  read: MedicineSoFar,
  sameAmount: boolean,
  { newId, locale }: Reading,
): ScheduleDraft {
  const next = scheduleOf(read, schedule, newId, locale);
  if (!sameAmount) return next;
  const before = new Map(schedule.times.map((row) => [row.time, row]));
  return { ...next, times: next.times.map((row) => before.get(row.time) ?? row) };
}

const scheduledFields = ["times", "amount", "asNeeded", "repeats", "everyHours"] as const;

function changedFields(
  draft: NewMedicineDraft,
  read: MedicineSoFar,
  differs: (field: keyof MedicineSoFar) => boolean,
  { locale, today }: Reading,
): Partial<NewMedicineDraft> {
  const amount = (value: number | null) => (value === null ? "" : writeNumber(value, locale));
  const form = read.form ?? draft.form;
  const next: Partial<Record<keyof MedicineSoFar, Partial<NewMedicineDraft>>> = {
    name: { name: read.name ?? "" },
    strength: { strength: read.strength ?? "" },
    form: { form, unit: unitForForm(form, read.unit ?? undefined) },
    unit: { form, unit: unitForForm(form, read.unit ?? undefined) },
    boxSize: { boxSize: amount(read.boxSize) },
    stock: { stock: amount(read.stock) },
    notes: { notes: read.notes ?? "" },
    courseDays: { courseEnd: { ...draft.courseEnd, lastDay: lastDayOf(read.courseDays, today) } },
  };
  return Object.assign({}, ...comparedFields.filter(differs).map((field) => next[field]));
}

const comparedFields = [
  "name",
  "strength",
  "form",
  "unit",
  "boxSize",
  "stock",
  "notes",
  "courseDays",
] as const;

function withChange(
  medicine: ChatMedicine,
  sent: MedicineSoFar,
  answered: ReadMedicine,
  reading: Reading,
): ChatMedicine {
  const read = {
    ...answered,
    name: answered.name ?? sent.name,
    form: answered.form ?? sent.form,
    unit: answered.form === null ? sent.unit : answered.unit,
  };
  const differs = (field: keyof MedicineSoFar) =>
    JSON.stringify(read[field]) !== JSON.stringify(sent[field]);
  const fields = changedFields(medicine.draft, read, differs, reading);
  const newSchedule = scheduledFields.some(differs);
  if (Object.keys(fields).length === 0 && !newSchedule) return medicine;
  const schedules = medicine.draft.schedules.map((schedule, index) =>
    newSchedule && index === 0
      ? rescheduled(schedule, read, !differs("amount"), reading)
      : schedule,
  );
  const renamed = differs("name") || differs("strength");
  return {
    ...medicine,
    draft: { ...medicine.draft, ...fields, schedules },
    match: renamed ? catalogMatchOf(read) : medicine.match,
    formKnown: medicine.formKnown || differs("form"),
  };
}

export function applyReading(
  medicines: readonly ChatMedicine[],
  sent: readonly MedicineSoFar[],
  { drafts, removed }: MedicineDrafts,
  via: CreatedVia,
  reading: Reading,
) {
  const changed = medicines.map((medicine, index) => {
    const before = sent[index];
    const read = drafts.findLast(({ changes }) => changes === index + 1);
    return before && read ? withChange(medicine, before, read, reading) : medicine;
  });
  const kept = changed.filter((_, index) => !removed.includes(index + 1));
  const added = drafts
    .filter(({ changes }) => changes === null)
    .map((read) => newMedicine(read, via, reading));
  const same = kept.length === medicines.length && kept.every((one, at) => one === medicines[at]);
  return { medicines: [...kept, ...added], changed: added.length > 0 || !same };
}

function withSchedules(
  medicine: ChatMedicine,
  change: (schedule: ScheduleDraft) => ScheduleDraft,
): ChatMedicine {
  const { draft } = medicine;
  return { ...medicine, draft: { ...draft, schedules: draft.schedules.map(change) } };
}

export function withTimes(
  medicine: ChatMedicine,
  times: readonly string[],
  newId: () => string,
): ChatMedicine {
  return withSchedules(medicine, (schedule) => {
    if (schedule.times.every(({ time }) => time !== null)) return schedule;
    const amount = schedule.times[0]?.amount ?? "";
    return { ...schedule, times: times.map((time) => ({ key: newId(), time, amount })) };
  });
}

export function onlyWhenNeeded(medicine: ChatMedicine): ChatMedicine {
  return withSchedules(medicine, (schedule) => ({ ...schedule, kind: "as_needed" }));
}

export function withWeekdays(medicine: ChatMedicine, weekdays: readonly number[]): ChatMedicine {
  return withSchedules(medicine, (schedule) =>
    schedule.unit === "week" && schedule.weekdays.length === 0
      ? { ...schedule, weekdays: [...weekdays] }
      : schedule,
  );
}

export function withAmount(
  medicine: ChatMedicine,
  amount: number,
  locale: string,
  form?: MedicineForm,
): ChatMedicine {
  const dosed = withSchedules(medicine, (schedule) => ({
    ...schedule,
    times: schedule.times.map((row) =>
      doseOf(row.amount, locale) === null ? { ...row, amount: writeNumber(amount, locale) } : row,
    ),
  }));
  if (form === undefined) return dosed;
  return { ...dosed, formKnown: true, draft: { ...dosed.draft, form, unit: unitForForm(form) } };
}

export function withStock(
  medicine: ChatMedicine,
  stock: number | null,
  locale: string,
): ChatMedicine {
  return {
    ...medicine,
    stockAsked: true,
    draft: { ...medicine.draft, stock: stock === null ? "" : writeNumber(stock, locale) },
  };
}

export function typedNumber(question: Question | undefined, text: string, locale: string) {
  const number = readNumber(text, locale);
  if (number === null) return null;
  if (question?.about === "amount") return doseOf(text, locale);
  return question?.about === "stock" && number <= limits.stock ? number : null;
}
