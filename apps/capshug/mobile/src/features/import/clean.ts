import {
  cutBetweenCharacters,
  nearestPaletteColor,
  packedRgba,
  type ImportReport,
} from "@quintal/import/client";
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

export function cleanOldCapshug(
  rows: OldCapshugRows,
  {
    now,
    timeZone,
    currency,
    unnamed,
    newId,
  }: {
    now: Date;
    timeZone: string;
    currency: string | null;
    unnamed: string;
    newId: () => string;
  },
): CleanedCapshug {
  let adjusted = 0;
  let leftBehind = 0;
  const changed = () => {
    adjusted += 1;
  };

  function limitedText(value: OldValue | undefined, max: number) {
    const spaced = text(value);
    const kept = cutBetweenCharacters(spaced, max).trim();
    if (kept !== spaced) changed();
    return kept;
  }

  function amountOf(value: OldValue | undefined) {
    const amount = numberOf(value);
    if (amount === null || amount <= 0) {
      changed();
      return 1;
    }
    if (amount > limits.amount) {
      changed();
      return limits.amount;
    }
    return amount;
  }

  const plansByMedicine = Map.groupBy(rows.plans, (plan) => String(plan.medication_id));
  const ingestionsByMedicine = Map.groupBy(rows.ingestions, (row) => String(row.medication_id));
  const refillsByMedicine = Map.groupBy(rows.refills, (row) => String(row.medication_id));

  function schedulesOf(medication: OldRow) {
    const plans = plansByMedicine.get(String(medication.id)) ?? [];
    const live = plans.filter((plan) => plan.ends_at == null);
    const scheduleFor = new Map<string, string>();
    const schedules: ScheduleInput[] = [];
    const asNeeded = () => {
      const id = newId();
      schedules.push({
        id,
        kind: "as_needed",
        startsOn: clockAt(now.toISOString(), timeZone).date,
      });
      return id;
    };
    function addLivePlans() {
      const merged = new Map<string, Extract<ScheduleInput, { kind: "times" }>>();
      const sorted = [...live].sort((a, b) => byText(String(a.starts_at), String(b.starts_at)));
      for (const plan of sorted) {
        const step = steps[String(plan.frequency)];
        const startsAt = instantOf(plan.starts_at);
        if (!step || !startsAt) {
          changed();
          continue;
        }
        const { date, time } = clockAt(startsAt, timeZone);
        const amount = amountOf(plan.dosage);
        const label = limitedText(plan.label, limits.labelLength) || null;
        const afterLast = medication.schedule_type === "afterCompletion";
        if (
          step.kind === "hours" ||
          (afterLast && step.hours > 0 && step.hours <= limits.everyHours)
        ) {
          const id = newId();
          scheduleFor.set(String(plan.id), id);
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
        if (same && !same.times.some((dose) => dose.time === time)) {
          same.times.push({ time, amount });
          scheduleFor.set(String(plan.id), same.id);
          continue;
        }
        const id = same?.id ?? newId();
        scheduleFor.set(String(plan.id), id);
        if (same) continue;
        const schedule = {
          id,
          kind: "times" as const,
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
    }
    if (medication.schedule_type === "asNeeded" || live.length === 0) {
      asNeeded();
    } else {
      addLivePlans();
      if (schedules.length === 0) asNeeded();
    }
    for (const schedule of schedules) {
      if (schedule.kind === "times") schedule.times.sort((a, b) => byText(a.time, b.time));
    }
    const kept = schedules.slice(0, limits.schedulesPerMedicine);
    if (kept.length < schedules.length) changed();
    const keptIds = new Set(kept.map(({ id }) => id));
    for (const [plan, id] of scheduleFor) if (!keptIds.has(id)) scheduleFor.delete(plan);
    const successor = new Map<string, string>();
    for (const plan of plans) {
      if (plan.ends_at == null) continue;
      const next = plans.find(
        (other) => other.effective_from != null && other.effective_from === plan.ends_at,
      );
      if (next) successor.set(String(plan.id), String(next.id));
    }
    const resolve = (planId: string) => {
      let current: string | undefined = planId;
      for (let hops = 0; current !== undefined && hops <= plans.length; hops += 1) {
        const id = scheduleFor.get(current);
        if (id) return id;
        current = successor.get(current);
      }
      return null;
    };
    return { schedules: kept, resolve };
  }

  function dosesOf(medication: OldRow, resolve: (planId: string) => string | null) {
    const doses: ImportDose[] = [];
    const slots = new Set<string>();
    for (const row of ingestionsByMedicine.get(String(medication.id)) ?? []) {
      const taken = row.status === "taken" || row.legacy === 1;
      if (!taken && row.status !== "skipped") {
        leftBehind += 1;
        continue;
      }
      const scheduleId =
        row.legacy === 1 || row.schedule_plan_id == null
          ? null
          : resolve(String(row.schedule_plan_id));
      const takenAt = instantOf(row.ingested_date);
      const dueAt =
        (scheduleId === null ? takenAt : instantOf(row.scheduled_date)) ??
        instantOf(row.scheduled_date) ??
        takenAt ??
        instantOf(row.created_at);
      if (dueAt === null || (scheduleId === null && !taken)) {
        leftBehind += 1;
        continue;
      }
      const slot = `${scheduleId}#${clockAt(dueAt, timeZone).date}T${clockAt(dueAt, timeZone).time}`;
      if (scheduleId !== null && slots.has(slot)) {
        leftBehind += 1;
        continue;
      }
      slots.add(slot);
      doses.push({
        scheduleId,
        dueAt,
        amount: amountOf(row.dosage),
        status: taken ? "taken" : "skipped",
        takenAt: taken ? (takenAt ?? dueAt) : null,
      });
    }
    return doses.sort((a, b) => byText(a.dueAt, b.dueAt));
  }

  function refillsOf(medication: OldRow) {
    const refills: ImportRefill[] = [];
    for (const row of refillsByMedicine.get(String(medication.id)) ?? []) {
      const occurredAt = instantOf(row.date) ?? instantOf(row.created_at);
      const quantity = numberOf(row.quantity);
      if (occurredAt === null || quantity === null || quantity <= 0) {
        leftBehind += 1;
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

  function medicineOf(medication: OldRow): ImportMedicine {
    const { schedules, resolve } = schedulesOf(medication);
    const doses = dosesOf(medication, resolve);
    const refills = refillsOf(medication);
    const name = limitedText(medication.name, limits.nameLength);
    if (!name) changed();
    const form = oneOf<MedicineForm>(medicineForms, medication.form);
    if (!form) changed();
    const status = oneOf<MedicineStatus>(medicineStatuses, medication.status);
    if (!status) changed();
    const stock = numberOf(medication.remaining_quantity);
    if (stock !== null && stock < 0) changed();
    const clampedStock = stock === null ? null : Math.max(0, Math.min(stock, limits.stock));
    const courseStock = numberOf(medication.treatment_ends_at_quantity);
    const color = numberOf(medication.color);
    const createdAt =
      instantOf(medication.created_at) ??
      [
        ...doses.map(({ dueAt }) => dueAt),
        ...refills.map(({ occurredAt }) => occurredAt),
      ].sort()[0] ??
      now.toISOString();
    return {
      name: name || unnamed,
      activeIngredient: null,
      strength: limitedText(medication.strength, limits.strengthLength) || null,
      form: form ?? "pill",
      color: color === null ? "blue" : nearestPaletteColor(packedRgba(color), hues),
      notes: limitedText(medication.notes, limits.notesLength),
      alert: oneOf<AlertKind>(alertKinds, medication.delivery) ?? "notification",
      catalogCode: null,
      status: status ?? "active",
      pausedUntil: status === "paused" ? instantOf(medication.paused_until) : null,
      courseEndsAt: instantOf(medication.treatment_ends_on),
      courseEndsAtStock:
        courseStock === null || courseStock < 0 ? null : Math.min(courseStock, limits.stock),
      stock: clampedStock,
      schedules,
      doses,
      refills,
      createdAt,
    };
  }
  const medicines: ImportMedicine[] = [];
  const ordered = [...rows.medications].sort((a, b) =>
    byText(instantOf(a.created_at) ?? "", instantOf(b.created_at) ?? ""),
  );
  for (const medication of ordered) {
    const before = { adjusted, leftBehind };
    const medicine = medicineOf(medication);
    const checked = legacyImportPayloadSchema.safeParse({
      sourceVersion: "5.x",
      timeZone,
      medicines: [medicine],
      badges: [],
    });
    if (!checked.success) {
      adjusted = before.adjusted;
      leftBehind = before.leftBehind + 1 + medicine.doses.length + medicine.refills.length;
      continue;
    }
    medicines.push(medicine);
  }

  const keptMedicines = medicines.slice(0, limits.medicinesPerAccount);
  for (const dropped of medicines.slice(limits.medicinesPerAccount)) {
    leftBehind += 1 + dropped.doses.length + dropped.refills.length;
  }
  const keepLatest = <Row>(
    rowsOf: (medicine: ImportMedicine) => Row[],
    at: (row: Row) => string,
    max: number,
  ) => {
    const all = keptMedicines.flatMap((medicine) => rowsOf(medicine).map((row) => at(row)));
    if (all.length <= max) return;
    const cutoff = all.sort(byText).at(-max)!;
    for (const medicine of keptMedicines) {
      const kept = rowsOf(medicine).filter((row) => at(row) >= cutoff);
      leftBehind += rowsOf(medicine).length - kept.length;
      rowsOf(medicine).splice(0, Infinity, ...kept);
    }
  };
  keepLatest(
    (medicine) => medicine.doses,
    ({ dueAt }) => dueAt,
    limits.importedDoses,
  );
  keepLatest(
    (medicine) => medicine.refills,
    ({ occurredAt }) => occurredAt,
    limits.importedRefills,
  );

  const earned: { badge: Badge; earnedAt: string }[] = [];
  for (const row of rows.achievements) {
    const badge = oneOf<Badge>(knownBadges, row.kind);
    const earnedAt = instantOf(row.earned_at) ?? instantOf(row.created_at);
    if (!badge || !earnedAt) {
      leftBehind += 1;
      continue;
    }
    earned.push({ badge, earnedAt });
  }

  const payload: LegacyImportPayload = {
    sourceVersion: "5.x",
    timeZone,
    medicines: keptMedicines,
    badges: earned.slice(0, limits.importedBadges),
  };
  const plan = normalizeLegacyImport(legacyImportPayloadSchema.parse(payload));
  const count = (of: (medicine: (typeof plan.medicines)[number]) => number) =>
    plan.medicines.reduce((total, medicine) => total + of(medicine), 0);
  return {
    payload,
    summary: {
      medicines: plan.medicines.length,
      ...(rows.medications.length > plan.medicines.length
        ? { missingMedicines: rows.medications.length - plan.medicines.length }
        : {}),
      doses: count(({ doses }) => doses.length),
      refills: count(({ refills }) => refills.length),
      badges: plan.badges.length,
    },
    report: { adjusted, leftBehind },
  };
}
