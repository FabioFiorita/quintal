import { cutBetweenCharacters } from "@quintal/api/contracts/rules";
import { nearestPaletteColor, packedRgba, type ImportReport } from "@quintal/import/client";
import type { OldRow, OldValue } from "@quintal/import/device";
import {
  alertKinds,
  badges as knownBadges,
  legacyImportPayloadSchema,
  limits,
  medicineForms,
  medicineStatuses,
  normalizeLegacyImport,
  type AlertKind,
  type Badge,
  type LegacyImportPayload,
  type MedicineForm,
  type MedicineStatus,
  type RepeatUnit,
  type ScheduleInput,
} from "@capshug/contracts";
import { localDate } from "../../ui/dates.ts";

export interface OldCapshugRows {
  medications: readonly OldRow[];
  plans: readonly OldRow[];
  ingestions: readonly OldRow[];
  refills: readonly OldRow[];
  achievements: readonly OldRow[];
}

export interface OldCapshugSummary {
  missingMedicines?: number;
  medicines: number;
  doses: number;
  refills: number;
  badges: number;
}

export interface CleanedCapshug {
  payload: LegacyImportPayload;
  summary: OldCapshugSummary;
  report: ImportReport;
}

type ImportMedicine = LegacyImportPayload["medicines"][number];
type ImportDose = ImportMedicine["doses"][number];
type ImportRefill = ImportMedicine["refills"][number];
type TimesSchedule = Extract<ScheduleInput, { kind: "times" }>;

interface Setting {
  readonly now: Date;
  readonly timeZone: string;
  readonly currency: string | null;
  readonly unnamed: string;
  readonly newId: () => string;
}

interface Cleaning extends Setting {
  readonly changed: () => void;
  readonly leaveBehind: (count?: number) => void;
}

const hues = {
  red: 25,
  orange: 48,
  amber: 70,
  green: 150,
  teal: 183,
  sky: 237,
  blue: 260,
  violet: 293,
  pink: 354,
} as const;

type Step =
  | { kind: "hours"; hours: number }
  | { kind: "calendar"; every: number; unit: RepeatUnit; hours: number };

const steps: Record<string, Step> = {
  everyHour: { kind: "hours", hours: 1 },
  everyTwoHours: { kind: "hours", hours: 2 },
  everyThreeHours: { kind: "hours", hours: 3 },
  everyFourHours: { kind: "hours", hours: 4 },
  everySixHours: { kind: "hours", hours: 6 },
  everyEightHours: { kind: "hours", hours: 8 },
  everyTwelveHours: { kind: "hours", hours: 12 },
  everyDay: { kind: "calendar", every: 1, unit: "day", hours: 24 },
  everyTwoDays: { kind: "calendar", every: 2, unit: "day", hours: 48 },
  everyThreeDays: { kind: "calendar", every: 3, unit: "day", hours: 72 },
  everyFiveDays: { kind: "calendar", every: 5, unit: "day", hours: 120 },
  everyWeek: { kind: "calendar", every: 1, unit: "week", hours: 168 },
  everyTwoWeeks: { kind: "calendar", every: 2, unit: "week", hours: 336 },
  everyMonth: { kind: "calendar", every: 1, unit: "month", hours: 0 },
  everyTwoMonths: { kind: "calendar", every: 2, unit: "month", hours: 0 },
  everyThreeMonths: { kind: "calendar", every: 3, unit: "month", hours: 0 },
  everySixMonths: { kind: "calendar", every: 6, unit: "month", hours: 0 },
  everyYear: { kind: "calendar", every: 1, unit: "year", hours: 0 },
};

const oldDate = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)Z?$/;

function instantOf(value: OldValue | undefined): string | null {
  if (typeof value !== "string") return null;
  const match = oldDate.exec(value.trim());
  if (!match) return null;
  const at = Date.parse(`${match[1]}T${match[2]}Z`);
  return Number.isNaN(at) ? null : new Date(at).toISOString();
}

function text(value: OldValue | undefined) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function numberOf(value: OldValue | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function oneOf<Value extends string>(options: readonly Value[], value: OldValue | undefined) {
  return options.find((option) => option === value);
}

function isoWeekday(date: string) {
  return ((new Date(`${date}T00:00:00.000Z`).getUTCDay() + 6) % 7) + 1;
}

function clockAt(instant: string, timeZone: string) {
  const at = Date.parse(instant);
  return {
    date: localDate(at, timeZone),
    time: new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(at),
  };
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function counted(setting: Setting) {
  const report = { adjusted: 0, leftBehind: 0 };
  const cleaning: Cleaning = {
    ...setting,
    changed: () => {
      report.adjusted += 1;
    },
    leaveBehind: (count = 1) => {
      report.leftBehind += count;
    },
  };
  return { cleaning, report };
}

function limitedText({ changed }: Cleaning, value: OldValue | undefined, max: number) {
  const spaced = text(value);
  const kept = cutBetweenCharacters(spaced, max).trim();
  if (kept !== spaced) changed();
  return kept;
}

function knownOr<Value extends string>(
  { changed }: Cleaning,
  options: readonly Value[],
  value: OldValue | undefined,
  otherwise: Value,
) {
  const known = oneOf(options, value);
  if (known === undefined) changed();
  return known ?? otherwise;
}

function amountOf({ changed }: Cleaning, value: OldValue | undefined) {
  const amount = numberOf(value);
  if (amount !== null && amount > 0 && amount <= limits.amount) return amount;
  changed();
  return amount !== null && amount > 0 ? limits.amount : 1;
}

function schedulesFromPlans(cleaning: Cleaning, plans: readonly OldRow[], afterLast: boolean) {
  const { timeZone, newId, changed } = cleaning;
  const schedules: ScheduleInput[] = [];
  const scheduleOfPlan = new Map<string, string>();
  const merged = new Map<string, TimesSchedule>();
  for (const plan of [...plans].sort((a, b) => byText(String(a.starts_at), String(b.starts_at)))) {
    const step = steps[String(plan.frequency)];
    const startsAt = instantOf(plan.starts_at);
    if (!step || !startsAt) {
      changed();
      continue;
    }
    const { date, time } = clockAt(startsAt, timeZone);
    const amount = amountOf(cleaning, plan.dosage);
    const label = limitedText(cleaning, plan.label, limits.labelLength) || null;
    const countsHours = afterLast && step.hours > 0 && step.hours <= limits.everyHours;
    if (step.kind === "hours" || countsHours) {
      const id = newId();
      scheduleOfPlan.set(String(plan.id), id);
      schedules.push({
        id,
        kind: afterLast ? "after_last" : "interval",
        everyHours: step.hours,
        first: { time, amount },
        startsOn: date,
        label,
      });
      continue;
    }
    if (afterLast) changed();
    const key = `${step.every}${step.unit}#${date}#${label ?? ""}`;
    const same = merged.get(key);
    const id = same?.id ?? newId();
    scheduleOfPlan.set(String(plan.id), id);
    if (same) {
      if (!same.times.some((dose) => dose.time === time)) same.times.push({ time, amount });
      continue;
    }
    const schedule: TimesSchedule = {
      id,
      kind: "times",
      times: [{ time, amount }],
      every: step.every,
      unit: step.unit,
      weekdays: step.unit === "week" ? [isoWeekday(date)] : null,
      startsOn: date,
      label,
    };
    merged.set(key, schedule);
    schedules.push(schedule);
  }
  for (const { times } of merged.values()) times.sort((a, b) => byText(a.time, b.time));
  return { schedules, scheduleOfPlan };
}

function followPlans(plans: readonly OldRow[], scheduleOfPlan: ReadonlyMap<string, string>) {
  const successor = new Map<string, string>();
  for (const plan of plans) {
    if (plan.ends_at == null) continue;
    const next = plans.find(
      (other) => other.effective_from != null && other.effective_from === plan.ends_at,
    );
    if (next) successor.set(String(plan.id), String(next.id));
  }
  return (planId: string) => {
    let current: string | undefined = planId;
    for (let hops = 0; current !== undefined && hops <= plans.length; hops += 1) {
      const id = scheduleOfPlan.get(current);
      if (id) return id;
      current = successor.get(current);
    }
    return null;
  };
}

function schedulesOf(cleaning: Cleaning, medication: OldRow, plans: readonly OldRow[]) {
  const live =
    medication.schedule_type === "asNeeded" ? [] : plans.filter((plan) => plan.ends_at == null);
  const { schedules, scheduleOfPlan } = schedulesFromPlans(
    cleaning,
    live,
    medication.schedule_type === "afterCompletion",
  );
  if (schedules.length === 0) {
    const startsOn = clockAt(cleaning.now.toISOString(), cleaning.timeZone).date;
    schedules.push({ id: cleaning.newId(), kind: "as_needed", startsOn });
  }
  const kept = schedules.slice(0, limits.schedulesPerMedicine);
  if (kept.length < schedules.length) cleaning.changed();
  const keptIds = new Set(kept.map(({ id }) => id));
  const keptPlans = new Map([...scheduleOfPlan].filter(([, id]) => keptIds.has(id)));
  return { schedules: kept, scheduleFor: followPlans(plans, keptPlans) };
}

type ScheduleFor = ReturnType<typeof schedulesOf>["scheduleFor"];

function momentOf(row: OldRow, scheduleFor: ScheduleFor) {
  const taken = row.status === "taken" || row.legacy === 1;
  if (!taken && row.status !== "skipped") return null;
  const planned = row.legacy !== 1 && row.schedule_plan_id != null;
  const scheduleId = planned ? scheduleFor(String(row.schedule_plan_id)) : null;
  if (scheduleId === null && !taken) return null;
  const takenAt = instantOf(row.ingested_date);
  const scheduledAt = instantOf(row.scheduled_date);
  const dueAt =
    (scheduleId === null ? (takenAt ?? scheduledAt) : (scheduledAt ?? takenAt)) ??
    instantOf(row.created_at);
  if (dueAt === null) return null;
  return {
    scheduleId,
    dueAt,
    status: taken ? ("taken" as const) : ("skipped" as const),
    takenAt: taken ? (takenAt ?? dueAt) : null,
  };
}

function dosesOf(cleaning: Cleaning, rows: readonly OldRow[], scheduleFor: ScheduleFor) {
  const doses: ImportDose[] = [];
  const slots = new Set<string>();
  for (const row of rows) {
    const moment = momentOf(row, scheduleFor);
    if (moment === null) {
      cleaning.leaveBehind();
      continue;
    }
    if (moment.scheduleId !== null) {
      const { date, time } = clockAt(moment.dueAt, cleaning.timeZone);
      const slot = `${moment.scheduleId}#${date}T${time}`;
      if (slots.has(slot)) {
        cleaning.leaveBehind();
        continue;
      }
      slots.add(slot);
    }
    doses.push({ ...moment, amount: amountOf(cleaning, row.dosage) });
  }
  return doses.sort((a, b) => byText(a.dueAt, b.dueAt));
}

function refillsOf({ currency, leaveBehind }: Cleaning, rows: readonly OldRow[]) {
  const refills: ImportRefill[] = [];
  for (const row of rows) {
    const occurredAt = instantOf(row.date) ?? instantOf(row.created_at);
    const quantity = numberOf(row.quantity);
    if (occurredAt === null || quantity === null || quantity <= 0) {
      leaveBehind();
      continue;
    }
    const price = numberOf(row.price);
    const priced = price !== null && price >= 0 && currency !== null;
    refills.push({
      quantity: Math.min(quantity, limits.stock),
      priceCents: priced ? Math.min(Math.round(price * 100), limits.priceCents) : null,
      currency: priced ? currency : null,
      occurredAt,
    });
  }
  return refills.sort((a, b) => byText(a.occurredAt, b.occurredAt));
}

function stockOf(cleaning: Cleaning, medication: OldRow) {
  const stock = numberOf(medication.remaining_quantity);
  const courseStock = numberOf(medication.treatment_ends_at_quantity);
  if (stock !== null && stock < 0) cleaning.changed();
  return {
    stock: stock === null ? null : Math.max(0, Math.min(stock, limits.stock)),
    courseEndsAtStock:
      courseStock === null || courseStock < 0 ? null : Math.min(courseStock, limits.stock),
  };
}

function medicineOf(
  cleaning: Cleaning,
  medication: OldRow,
  old: { plans: readonly OldRow[]; ingestions: readonly OldRow[]; refills: readonly OldRow[] },
): ImportMedicine {
  const { schedules, scheduleFor } = schedulesOf(cleaning, medication, old.plans);
  const doses = dosesOf(cleaning, old.ingestions, scheduleFor);
  const refills = refillsOf(cleaning, old.refills);
  const name = limitedText(cleaning, medication.name, limits.nameLength);
  if (!name) cleaning.changed();
  const status = knownOr<MedicineStatus>(cleaning, medicineStatuses, medication.status, "active");
  const color = numberOf(medication.color);
  const firstRecord = [doses[0]?.dueAt, refills[0]?.occurredAt]
    .filter((at) => at !== undefined)
    .sort()[0];
  return {
    name: name || cleaning.unnamed,
    activeIngredient: null,
    strength: limitedText(cleaning, medication.strength, limits.strengthLength) || null,
    form: knownOr<MedicineForm>(cleaning, medicineForms, medication.form, "pill"),
    color: color === null ? "blue" : nearestPaletteColor(packedRgba(color), hues),
    notes: limitedText(cleaning, medication.notes, limits.notesLength),
    alert: oneOf<AlertKind>(alertKinds, medication.delivery) ?? "notification",
    catalogCode: null,
    status,
    pausedUntil: status === "paused" ? instantOf(medication.paused_until) : null,
    courseEndsAt: instantOf(medication.treatment_ends_on),
    ...stockOf(cleaning, medication),
    schedules,
    doses,
    refills,
    createdAt: instantOf(medication.created_at) ?? firstRecord ?? cleaning.now.toISOString(),
  };
}

const recordsOf = ({ doses, refills }: ImportMedicine) => doses.length + refills.length;

function cleanMedicines({ cleaning, report }: ReturnType<typeof counted>, rows: OldCapshugRows) {
  const plans = Map.groupBy(rows.plans, (row) => String(row.medication_id));
  const ingestions = Map.groupBy(rows.ingestions, (row) => String(row.medication_id));
  const refills = Map.groupBy(rows.refills, (row) => String(row.medication_id));
  const medicines: ImportMedicine[] = [];
  const oldestFirst = [...rows.medications].sort((a, b) =>
    byText(instantOf(a.created_at) ?? "", instantOf(b.created_at) ?? ""),
  );
  for (const medication of oldestFirst) {
    const id = String(medication.id);
    const own = counted(cleaning);
    const medicine = medicineOf(own.cleaning, medication, {
      plans: plans.get(id) ?? [],
      ingestions: ingestions.get(id) ?? [],
      refills: refills.get(id) ?? [],
    });
    const fits = legacyImportPayloadSchema.safeParse({
      sourceVersion: "5.x",
      timeZone: cleaning.timeZone,
      medicines: [medicine],
      badges: [],
    }).success;
    if (!fits) {
      cleaning.leaveBehind(1 + recordsOf(medicine));
      continue;
    }
    report.adjusted += own.report.adjusted;
    report.leftBehind += own.report.leftBehind;
    medicines.push(medicine);
  }
  return medicines;
}

function startOfLatest(instants: readonly string[], max: number) {
  return instants.length <= max ? "" : ([...instants].sort(byText).at(-max) ?? "");
}

function withinLimits({ leaveBehind }: Cleaning, medicines: readonly ImportMedicine[]) {
  const kept = medicines.slice(0, limits.medicinesPerAccount);
  for (const dropped of medicines.slice(limits.medicinesPerAccount)) {
    leaveBehind(1 + recordsOf(dropped));
  }
  const dosesFrom = startOfLatest(
    kept.flatMap(({ doses }) => doses.map(({ dueAt }) => dueAt)),
    limits.importedDoses,
  );
  const refillsFrom = startOfLatest(
    kept.flatMap(({ refills }) => refills.map(({ occurredAt }) => occurredAt)),
    limits.importedRefills,
  );
  return kept.map((medicine) => {
    const latest = {
      ...medicine,
      doses: medicine.doses.filter(({ dueAt }) => dueAt >= dosesFrom),
      refills: medicine.refills.filter(({ occurredAt }) => occurredAt >= refillsFrom),
    };
    leaveBehind(recordsOf(medicine) - recordsOf(latest));
    return latest;
  });
}

function badgesOf({ leaveBehind }: Cleaning, achievements: readonly OldRow[]) {
  const earned: { badge: Badge; earnedAt: string }[] = [];
  for (const row of achievements) {
    const badge = oneOf<Badge>(knownBadges, row.kind);
    const earnedAt = instantOf(row.earned_at) ?? instantOf(row.created_at);
    if (badge && earnedAt) earned.push({ badge, earnedAt });
    else leaveBehind();
  }
  return earned.slice(0, limits.importedBadges);
}

export function cleanOldCapshug(rows: OldCapshugRows, setting: Setting): CleanedCapshug {
  const count = counted(setting);
  const payload: LegacyImportPayload = {
    sourceVersion: "5.x",
    timeZone: setting.timeZone,
    medicines: withinLimits(count.cleaning, cleanMedicines(count, rows)),
    badges: badgesOf(count.cleaning, rows.achievements),
  };
  const plan = normalizeLegacyImport(legacyImportPayloadSchema.parse(payload));
  const missing = rows.medications.length - plan.medicines.length;
  return {
    payload,
    summary: {
      medicines: plan.medicines.length,
      ...(missing > 0 ? { missingMedicines: missing } : {}),
      doses: plan.medicines.reduce((total, { doses }) => total + doses.length, 0),
      refills: plan.medicines.reduce((total, { refills }) => total + refills.length, 0),
      badges: plan.badges.length,
    },
    report: count.report,
  };
}
