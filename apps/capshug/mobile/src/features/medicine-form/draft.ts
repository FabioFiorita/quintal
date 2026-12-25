import {
  doseVerb,
  limits,
  newMedicineDefaults,
  unitForForm,
  type AlertKind,
  type CatalogMedicine,
  type CourseEnd,
  type CreateMedicine,
  type DoseUnit,
  type DoseVerb,
  type Medicine,
  type MedicineColor,
  type MedicineForm,
  type RepeatUnit,
  type ScheduleErrorCode,
  type ScheduleInput,
  type ScheduleKind,
  type UpdateMedicine,
  addDays,
  lastCourseDayOf,
} from "@capshug/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import type { ShownPerson } from "../people/people.ts";
import { atWallClock, laterTime, localDate } from "../../ui/dates.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { readAdded, readDose, readStock } from "../medicines/amounts.ts";

export interface DoseTimeDraft {
  readonly key: string;
  readonly time: string | null;
  readonly amount: string;
}

export interface ScheduleDraft {
  readonly id: string;
  readonly kind: ScheduleKind;
  readonly startsOn: string;
  readonly label: string;
  readonly times: readonly DoseTimeDraft[];
  readonly every: string;
  readonly unit: RepeatUnit;
  readonly weekdays: readonly number[];
  readonly breaks: boolean;
  readonly daysOn: string;
  readonly daysOff: string;
  readonly everyHours: string;
}

export interface MedicineDraft {
  readonly locale: string;
  readonly name: string;
  readonly form: MedicineForm;
  readonly unit: DoseUnit;
  readonly strength: string;
  readonly boxSize: string;
  readonly color: MedicineColor;
  readonly alert: AlertKind;
  readonly notes: string;
  readonly schedules: readonly ScheduleDraft[];
}

export interface CourseEndDraft {
  readonly lastDay: string | null;
  readonly stopAt: string;
}

export interface NewMedicineDraft extends MedicineDraft {
  readonly stock: string;
  readonly courseEnd: CourseEndDraft;
}

export type FieldProblem =
  | { readonly kind: "missingName" }
  | { readonly kind: "tooLong"; readonly max: number }
  | { readonly kind: "stock" }
  | { readonly kind: "boxSize" }
  | { readonly kind: "dose" }
  | { readonly kind: "missingTime"; readonly verb: DoseVerb }
  | { readonly kind: "whole"; readonly max: number }
  | { readonly kind: "lastDay" }
  | { readonly kind: "stopAt" }
  | { readonly kind: "schedule"; readonly code: ScheduleErrorCode };

export type Problems = Readonly<Record<string, FieldProblem>>;

export const fieldOf = {
  schedule: (index: number, field: string) => `schedules.${index}.${field}`,
  dose: (index: number, row: number) => `schedules.${index}.times.${row}.amount`,
  time: (index: number, row: number) => `schedules.${index}.times.${row}.time`,
};

export function newSchedule(id: string, timeKey: string, today: string): ScheduleDraft {
  return {
    id,
    kind: "times",
    startsOn: today,
    label: "",
    times: [{ key: timeKey, time: "08:00", amount: "1" }],
    every: "1",
    unit: "day",
    weekdays: [],
    breaks: false,
    daysOn: "21",
    daysOff: "7",
    everyHours: "8",
  };
}

export function newDoseTime(key: string, times: readonly DoseTimeDraft[]): DoseTimeDraft {
  const taken = new Set(times.map(({ time }) => time));
  const last = times.at(-1);
  let time = laterTime(last?.time ?? "08:00", 1);
  for (let tries = 1; tries < 24 && taken.has(time); tries += 1) time = laterTime(time, 1);
  return { key, time, amount: last?.amount ?? "1" };
}

export function newMedicineDraft(
  scheduleId: string,
  timeKey: string,
  today: string,
  locale: string,
): NewMedicineDraft {
  return {
    locale,
    name: "",
    form: "pill",
    unit: unitForForm("pill"),
    strength: "",
    boxSize: "",
    color: newMedicineDefaults.color,
    alert: newMedicineDefaults.alert,
    notes: "",
    schedules: [newSchedule(scheduleId, timeKey, today)],
    stock: "",
    courseEnd: { lastDay: null, stopAt: "" },
  };
}

function scheduleDraftOf(schedule: ScheduleInput, locale: string): ScheduleDraft {
  const base = newSchedule(schedule.id, `${schedule.id}-0`, schedule.startsOn);
  const doses = (times: readonly { time: string; amount: number }[]) =>
    times.map(({ time, amount }, row) => ({
      key: `${schedule.id}-${row}`,
      time,
      amount: writeNumber(amount, locale),
    }));
  const common = { ...base, kind: schedule.kind, label: schedule.label ?? "" };
  switch (schedule.kind) {
    case "times":
      return {
        ...common,
        times: doses(schedule.times),
        every: String(schedule.every),
        unit: schedule.unit,
        weekdays: schedule.weekdays ?? [],
        breaks: schedule.cycle != null,
        daysOn: String(schedule.cycle?.onDays ?? base.daysOn),
        daysOff: String(schedule.cycle?.offDays ?? base.daysOff),
      };
    case "interval":
    case "after_last":
      return { ...common, times: doses([schedule.first]), everyHours: String(schedule.everyHours) };
    case "as_needed":
      return common;
  }
}

export function medicineDraftOf(medicine: Medicine, locale: string): MedicineDraft {
  return {
    locale,
    name: medicine.name,
    form: medicine.form,
    unit: medicine.unit,
    strength: medicine.strength ?? "",
    boxSize: medicine.boxSize === null ? "" : writeNumber(medicine.boxSize, locale),
    color: medicine.color,
    alert: medicine.alert,
    notes: medicine.notes,
    schedules: medicine.schedules.map((schedule) => scheduleDraftOf(schedule, locale)),
  };
}

export function courseEndDraftOf(
  end: { readonly courseEndsAt?: string | null; readonly courseEndsAtStock?: number | null },
  locale: string,
  timeZone?: string,
): CourseEndDraft {
  return {
    lastDay: end.courseEndsAt == null ? null : lastCourseDayOf(end.courseEndsAt, timeZone),
    stopAt: end.courseEndsAtStock == null ? "" : writeNumber(end.courseEndsAtStock, locale),
  };
}

export function newMedicineDraftOf(input: CreateMedicine, locale: string): NewMedicineDraft {
  return {
    locale,
    name: input.name,
    form: input.form,
    unit: input.unit ?? unitForForm(input.form),
    strength: input.strength ?? "",
    boxSize: input.boxSize == null ? "" : writeNumber(input.boxSize, locale),
    color: input.color ?? newMedicineDefaults.color,
    alert: input.alert ?? newMedicineDefaults.alert,
    notes: input.notes ?? "",
    schedules: input.schedules.map((schedule) => scheduleDraftOf(schedule, locale)),
    stock: input.stock == null ? "" : writeNumber(input.stock, locale),
    courseEnd: courseEndDraftOf(input, locale),
  };
}

export function withFields(draft: NewMedicineDraft, fields: MedicineDraft): NewMedicineDraft {
  const followsBox = draft.stock === draft.boxSize;
  return { ...draft, ...fields, stock: followsBox ? fields.boxSize : draft.stock };
}

export const repetitions = [
  "every_day",
  "some_weekdays",
  "every_few_hours",
  "when_needed",
] as const;

export type Repetition = (typeof repetitions)[number];

export function repetitionOf(schedule: ScheduleDraft): Repetition | null {
  const once = schedule.every.trim() === "1";
  switch (schedule.kind) {
    case "as_needed":
      return "when_needed";
    case "interval":
      return "every_few_hours";
    case "after_last":
      return null;
    case "times":
      if (once && schedule.unit === "day" && !schedule.breaks) return "every_day";
      return once && schedule.unit === "week" ? "some_weekdays" : null;
  }
}

export function withRepetition(
  schedule: ScheduleDraft,
  repetition: Repetition,
  weekday: number,
): ScheduleDraft {
  const repeats = { kind: "times", every: "1", breaks: false } as const;
  switch (repetition) {
    case "every_day":
      return { ...schedule, ...repeats, unit: "day" };
    case "some_weekdays":
      return {
        ...schedule,
        ...repeats,
        unit: "week",
        weekdays: schedule.weekdays.length > 0 ? schedule.weekdays : [weekday],
      };
    case "every_few_hours":
      return { ...schedule, kind: "interval" };
    case "when_needed":
      return { ...schedule, kind: "as_needed" };
  }
}

class Checker {
  readonly problems: Record<string, FieldProblem> = {};

  readonly verb: DoseVerb;

  readonly locale: string;

  constructor(verb: DoseVerb, locale: string) {
    this.verb = verb;
    this.locale = locale;
  }

  flag(field: string, problem: FieldProblem) {
    if (!(field in this.problems)) this.problems[field] = problem;
  }

  text(field: string, value: string, max: number, required: boolean) {
    const text = value.trim();
    if (required && text === "") this.flag(field, { kind: "missingName" });
    if (text.length > max) this.flag(field, { kind: "tooLong", max });
    return text === "" ? null : text;
  }

  whole(field: string, value: string, max: number) {
    const number = Number(value.trim());
    const valid = /^\d+$/.test(value.trim()) && number >= 1 && number <= max;
    if (!valid) this.flag(field, { kind: "whole", max });
    return valid ? number : 1;
  }

  time(field: string, value: string | null) {
    if (value === null) this.flag(field, { kind: "missingTime", verb: this.verb });
    return value ?? "08:00";
  }

  dose(field: string, value: string) {
    const amount = readDose(value, this.locale);
    if (amount === null) this.flag(field, { kind: "dose" });
    return amount ?? 1;
  }

  get valid() {
    return Object.keys(this.problems).length === 0;
  }
}

function scheduleInput(check: Checker, schedule: ScheduleDraft, index: number): ScheduleInput {
  const field = (name: string) => fieldOf.schedule(index, name);
  const label = check.text(field("label"), spaced(schedule.label), limits.labelLength, false);
  const base = {
    id: schedule.id,
    startsOn: schedule.startsOn,
    label,
  };
  const used =
    schedule.kind === "times"
      ? schedule.times
      : schedule.kind === "as_needed"
        ? []
        : schedule.times.slice(0, 1);
  const doses = used.map((dose, row) => ({
    time: check.time(fieldOf.time(index, row), dose.time),
    amount: check.dose(fieldOf.dose(index, row), dose.amount),
  }));
  if (schedule.kind !== "as_needed" && doses.length === 0) {
    check.flag(field("times"), { kind: "missingTime", verb: check.verb });
  }
  switch (schedule.kind) {
    case "times": {
      const clock = used.map(({ time }) => time).filter((time) => time !== null);
      if (new Set(clock).size !== clock.length) {
        check.flag(field("times"), { kind: "schedule", code: "schedule_times_repeat" });
      }
      const every = check.whole(field("every"), schedule.every, limits.every[schedule.unit]);
      const daily = schedule.unit === "day" && every === 1;
      return {
        ...base,
        kind: "times",
        times: doses,
        every,
        unit: schedule.unit,
        weekdays:
          schedule.unit === "week" && schedule.weekdays.length > 0
            ? [...schedule.weekdays].sort((a, b) => a - b)
            : null,
        cycle:
          daily && schedule.breaks
            ? {
                onDays: check.whole(field("daysOn"), schedule.daysOn, limits.cycleDays),
                offDays: check.whole(field("daysOff"), schedule.daysOff, limits.cycleDays),
              }
            : null,
      };
    }
    case "interval":
    case "after_last":
      return {
        ...base,
        kind: schedule.kind,
        everyHours: check.whole(field("everyHours"), schedule.everyHours, limits.everyHours),
        first: doses[0] ?? { time: "08:00", amount: 1 },
      };
    case "as_needed":
      return { ...base, kind: "as_needed" };
  }
}

function medicineFields(check: Checker, draft: MedicineDraft) {
  return {
    name: check.text("name", spaced(draft.name), limits.nameLength, true) ?? "",
    form: draft.form,
    unit: draft.unit,
    strength: check.text("strength", spaced(draft.strength), limits.strengthLength, false),
    boxSize: boxSizeOf(check, draft.boxSize),
    color: draft.color,
    alert: draft.alert,
    notes: check.text("notes", draft.notes, limits.notesLength, false) ?? "",
    schedules: draft.schedules.map((schedule, index) => scheduleInput(check, schedule, index)),
  };
}

function stockOf(check: Checker, field: string, value: string, problem: FieldProblem) {
  if (value.trim() === "") return null;
  const amount = readStock(value, check.locale);
  if (amount === null) check.flag(field, problem);
  return amount;
}

function boxSizeOf(check: Checker, value: string) {
  if (value.trim() === "") return null;
  const amount = readAdded(value, check.locale);
  if (amount === null) check.flag("boxSize", { kind: "boxSize" });
  return amount;
}

function courseEndOf(
  check: Checker,
  draft: CourseEndDraft,
  today: string,
  counting: boolean,
  timeZone?: string,
): CourseEnd {
  const { lastDay } = draft;
  if (lastDay !== null && lastDay < today) {
    check.flag("lastDay", { kind: "lastDay" });
  }
  const stopAt = counting ? stockOf(check, "stopAt", draft.stopAt, { kind: "stopAt" }) : null;
  return {
    courseEndsAt: lastDay === null ? null : atWallClock(addDays(lastDay, 1), "00:00", timeZone),
    courseEndsAtStock: stopAt,
  };
}

function refuseStartsAfterEnd(
  check: Checker,
  schedules: readonly { readonly startsOn: string }[],
  end: CourseEnd,
  field: (index: number) => string,
  timeZone?: string,
) {
  if (end.courseEndsAt == null) return;
  const lastDay = lastCourseDayOf(end.courseEndsAt, timeZone);
  schedules.forEach((schedule, index) => {
    if (schedule.startsOn > lastDay) {
      check.flag(field(index), { kind: "schedule", code: "schedule_starts_after_course_end" });
    }
  });
}

const startsOnField = (index: number) => fieldOf.schedule(index, "startsOn");

export type Checked<Input> =
  | { readonly ok: true; readonly input: Input }
  | { readonly ok: false; readonly problems: Problems };

function result<Input>(check: Checker, input: Input): Checked<Input> {
  return check.valid ? { ok: true, input } : { ok: false, problems: check.problems };
}

export function createInput(
  draft: NewMedicineDraft,
  id: string,
  today: string,
): Checked<CreateMedicine> {
  const check = new Checker(doseVerb(draft.form), draft.locale);
  const fields = medicineFields(check, draft);
  const stock = stockOf(check, "stock", draft.stock, { kind: "stock" });
  const end = courseEndOf(check, draft.courseEnd, today, stock !== null);
  refuseStartsAfterEnd(check, fields.schedules, end, startsOnField);
  return result(check, { id, ...fields, stock, ...end });
}

export function inputFor(
  input: CreateMedicine,
  person: Pick<ShownPerson, "id" | "isSelf" | "timeZone"> | undefined,
): CreateMedicine {
  if (!person) return input;
  const owned = { ...input, personId: person.id };
  if (person.isSelf || input.courseEndsAt == null) return owned;
  const endsOn = localDate(Date.parse(input.courseEndsAt));
  return { ...owned, courseEndsAt: atWallClock(endsOn, "00:00", person.timeZone) };
}

export function catalogMatchOf({
  name,
  activeIngredient = null,
  catalogCode,
}: {
  readonly name: string | null;
  readonly activeIngredient?: string | null | undefined;
  readonly catalogCode?: string | null | undefined;
}): CatalogMedicine | null {
  return name && catalogCode ? { name, activeIngredient, catalogCode } : null;
}

export function withCatalogMatch(
  input: CreateMedicine,
  match: CatalogMedicine | null,
): CreateMedicine {
  if (match === null || spaced(match.name) !== input.name) return input;
  return { ...input, activeIngredient: match.activeIngredient, catalogCode: match.catalogCode };
}

export function updateInput(
  draft: MedicineDraft,
  medicine: Medicine,
  version: number,
  timeZone?: string,
): Checked<UpdateMedicine> {
  const check = new Checker(doseVerb(draft.form), draft.locale);
  const fields = medicineFields(check, draft);
  refuseStartsAfterEnd(check, fields.schedules, medicine, startsOnField, timeZone);
  return result(check, { version, ...fields });
}

export function courseEndInput(
  draft: CourseEndDraft,
  medicine: Medicine,
  today: string,
  locale: string,
  timeZone?: string,
): Checked<CourseEnd> {
  const check = new Checker(doseVerb(medicine.form), locale);
  const end = courseEndOf(check, draft, today, medicine.stock !== null, timeZone);
  refuseStartsAfterEnd(check, medicine.schedules, end, () => "lastDay", timeZone);
  return result(check, end);
}
