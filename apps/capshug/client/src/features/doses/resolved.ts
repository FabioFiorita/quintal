import { toThousandths } from "@quintal/api/contracts/rules";
import {
  dayOrder,
  doseTiming,
  openDoseState,
  localDateOf,
  localDueOf,
  type Dose,
  type Medicines,
  type Today,
} from "@capshug/contracts";
import { changeCachedQuery, restoreCachedQuery, type CachedChange } from "@quintal/api/client";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { medicinesKey, reloadsWhenSettled, restoreMedicines } from "../medicines/keys.ts";
import { daysKey, doseChange } from "./keys.ts";

export type Resolution = { status: "taken"; takenAt: string } | { status: "skipped" };

export function resolvedDose(dose: Dose, resolution: Resolution): Dose {
  const takenAt = resolution.status === "taken" ? resolution.takenAt : null;
  return {
    ...dose,
    status: resolution.status,
    snoozedUntil: null,
    takenAt,
    timing: doseTiming(dose, takenAt),
    version: dose.version + 1,
  };
}

function reopenedDose(dose: Dose, now: string): Dose {
  return {
    ...dose,
    status: openDoseState(dose, now),
    snoozedUntil: null,
    takenAt: null,
    timing: null,
    version: dose.version + 1,
  };
}

function inOrder(day: Today, medicines: Medicines): Today {
  const names = new Map(medicines.map(({ id, name }) => [id, name]));
  const order = dayOrder<Dose>(({ medicineId }) => names.get(medicineId) ?? "");
  const groups = day.groups
    .filter(({ doses }) => doses.length > 0)
    .map((group) => ({ ...group, doses: [...group.doses].sort(order) }))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return {
    ...day,
    groups,
    missed: [...day.missed].sort(order),
    done: [...day.done].sort(order),
    left: groups.reduce((count, { doses }) => count + doses.length, 0),
  };
}

export function isOnDay({ localDue, dueAt }: Dose, { date, timeZone }: Today) {
  if (localDue.startsWith(date)) return true;
  if (timeZone === null) return false;
  return localDateOf(dueAt, timeZone) === date;
}

function withDosesResolved(day: Today, doseIds: readonly string[], resolution: Resolution): Today {
  const ids = new Set(doseIds);
  const open = [...day.groups.flatMap(({ doses }) => doses), ...day.missed];
  const changed = open
    .filter(({ id }) => ids.has(id))
    .map((dose) => resolvedDose(dose, resolution));
  if (changed.length === 0) return day;
  return {
    ...withDosesKept(day, ({ id }) => !ids.has(id)),
    done: [...day.done, ...changed.filter((dose) => isOnDay(dose, day))],
  };
}

export function withDosesSnoozed(
  day: Today,
  doseIds: readonly string[],
  snoozedUntil: string,
): Today {
  const ids = new Set(doseIds);
  const snoozed = (dose: Dose) => (ids.has(dose.id) ? { ...dose, snoozedUntil } : dose);
  return {
    ...day,
    groups: day.groups.map((group) => ({ ...group, doses: group.doses.map(snoozed) })),
    missed: day.missed.map(snoozed),
  };
}

export interface AsNeededTaken {
  readonly id: string;
  readonly medicineId: string;
  readonly amount: number;
  readonly takenAt: string;
}

export function withAsNeededTaken(day: Today, taken: AsNeededTaken): Today {
  if (day.timeZone === null || day.done.some(({ id }) => id === taken.id)) return day;
  const localDue = localDueOf(taken.takenAt, day.timeZone);
  if (!localDue.startsWith(day.date)) return day;
  const dose: Dose = {
    ...taken,
    scheduleId: null,
    label: null,
    localDue,
    dueAt: taken.takenAt,
    status: "taken",
    missedAt: null,
    timing: null,
    snoozedUntil: null,
    source: "as_needed",
    version: 1,
  };
  return { ...day, done: [...day.done, dose] };
}

export function withDosesKept(day: Today, kept: (dose: Dose) => boolean): Today {
  return {
    ...day,
    groups: day.groups.map((group) => ({ ...group, doses: group.doses.filter(kept) })),
    missed: day.missed.filter(kept),
    done: day.done.filter(kept),
  };
}

export interface ResolvedDoses {
  readonly medicines: CachedChange<Medicines> | undefined;
  readonly days: readonly { readonly queryKey: QueryKey; readonly change: CachedChange<Today> }[];
}

export interface UndoRestore {
  readonly date: string;
  readonly doses: readonly Dose[];
}

interface StockDose {
  readonly medicineId: string;
  readonly amount: number;
}

function used(stock: number, doses: readonly StockDose[], medicineId: string) {
  const asked = doses
    .filter((dose) => dose.medicineId === medicineId)
    .reduce((sum, { amount }) => sum + amount, 0);
  return Math.min(asked, Math.max(stock, 0));
}

function withStockUsed(medicines: Medicines, doses: readonly StockDose[]): Medicines {
  return medicines.map((medicine) =>
    medicine.stock === null
      ? medicine
      : {
          ...medicine,
          stock: toThousandths(medicine.stock - used(medicine.stock, doses, medicine.id)),
        },
  );
}

function withStockReturned(
  medicines: Medicines,
  doses: readonly StockDose[],
  beforeTaking: Medicines | undefined,
): Medicines {
  const stockBefore = new Map(beforeTaking?.map(({ id, stock }) => [id, stock]));
  return medicines.map((medicine) =>
    medicine.stock === null
      ? medicine
      : {
          ...medicine,
          stock: toThousandths(
            medicine.stock + used(stockBefore.get(medicine.id) ?? Infinity, doses, medicine.id),
          ),
        },
  );
}

export async function changeCachedDays(
  queryClient: QueryClient,
  change: (day: Today) => Today,
  changeMedicines?: (medicines: Medicines) => Medicines,
): Promise<ResolvedDoses> {
  const days = queryClient.getQueryCache().findAll({ queryKey: daysKey });
  const named = queryClient.getQueryData<Medicines>(medicinesKey) ?? [];
  const [medicines, ...changes] = await Promise.all([
    changeMedicines && changeCachedQuery(queryClient, medicinesKey, changeMedicines),
    ...days.map(async ({ queryKey }) => ({
      queryKey,
      change: await changeCachedQuery<Today>(queryClient, queryKey, (day) => {
        const changed = change(day);
        return changed === day ? day : inOrder(changed, named);
      }),
    })),
  ]);
  return { medicines, days: changes };
}

export function takeFromStock(doses: readonly StockDose[]) {
  return doses.length === 0 ? undefined : (medicines: Medicines) => withStockUsed(medicines, doses);
}

function uniqueCachedDoses(
  queryClient: QueryClient,
  ids: readonly string[],
  select: (day: Today) => Dose[],
) {
  const doses = new Map<string, Dose>();
  for (const [, day] of queryClient.getQueriesData<Today>({ queryKey: daysKey })) {
    if (!day) continue;
    for (const dose of select(day)) {
      if (ids.includes(dose.id)) doses.set(dose.id, dose);
    }
  }
  return [...doses.values()];
}

export function resolveCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  resolution: Resolution,
): Promise<ResolvedDoses> {
  const taken =
    resolution.status === "taken"
      ? uniqueCachedDoses(queryClient, doseIds, (day) => [
          ...day.groups.flatMap(({ doses }) => doses),
          ...day.missed,
        ])
      : [];
  return changeCachedDays(
    queryClient,
    (day) => withDosesResolved(day, doseIds, resolution),
    takeFromStock(taken),
  );
}

function withOpenDose(groups: Today["groups"], dose: Dose): Today["groups"] {
  const known = groups.some(({ dueAt }) => dueAt === dose.dueAt);
  if (!known)
    return [...groups, { dueAt: dose.dueAt, time: dose.localDue.slice(11), doses: [dose] }];
  return groups.map((group) =>
    group.dueAt === dose.dueAt ? { ...group, doses: [...group.doses, dose] } : group,
  );
}

function withDosesUndone(
  day: Today,
  doseIds: readonly string[],
  restore: UndoRestore | undefined,
  now: string,
): Today {
  const shown = new Set(
    [...day.done, ...day.missed, ...day.groups.flatMap(({ doses }) => doses)].map(({ id }) => id),
  );
  const undone = [
    ...day.done.filter(({ id }) => doseIds.includes(id)),
    ...(restore?.date === day.date ? restore.doses.filter(({ id }) => !shown.has(id)) : []),
  ];
  if (undone.length === 0) return day;
  const reopened = undone
    .filter(({ source }) => source !== "as_needed")
    .map((dose) => reopenedDose(dose, now));
  return {
    ...day,
    done: day.done.filter(({ id }) => !doseIds.includes(id)),
    missed: [...day.missed, ...reopened.filter(({ status }) => status === "missed")],
    groups: reopened.filter(({ status }) => status !== "missed").reduce(withOpenDose, day.groups),
  };
}

export function undoCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  restore: UndoRestore | undefined,
  beforeTaking: Medicines | undefined,
) {
  const done = restore?.doses ?? uniqueCachedDoses(queryClient, doseIds, (day) => day.done);
  const taken = done.filter(({ status }) => status === "taken");
  const now = new Date().toISOString();
  return changeCachedDays(
    queryClient,
    (day) => withDosesUndone(day, doseIds, restore, now),
    taken.length === 0
      ? undefined
      : (medicines) => withStockReturned(medicines, taken, beforeTaking),
  );
}

export function restoreCachedDays(
  queryClient: QueryClient,
  changed: Pick<ResolvedDoses, "days"> | undefined,
) {
  for (const { queryKey, change } of changed?.days ?? []) {
    restoreCachedQuery(queryClient, queryKey, change);
  }
}

export const undoneWhenItFails = {
  ...reloadsWhenSettled,
  onError: (
    _error: unknown,
    _variables: unknown,
    before: ResolvedDoses | undefined,
    { client }: { client: QueryClient },
  ) => {
    if (client.isMutating(doseChange) > 1) return;
    restoreCachedDays(client, before);
    restoreMedicines(client, before?.medicines);
  },
};
