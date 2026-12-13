import {
  doseTiming,
  type Dose,
  type DoseChanges,
  type Medicines,
  type Today,
} from "@capshug/contracts";
import {
  changeCachedQuery,
  restoreCachedQuery,
  startCachedChange,
  type CachedChange,
} from "@quintal/api/client";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { medicinesKey, placeMedicines, undoMedicinesChange } from "../medicines/keys.ts";
import { daysKey } from "./keys.ts";

export type Resolution = { status: "taken"; takenAt: string } | { status: "skipped" };

function resolved(dose: Dose, resolution: Resolution): Dose {
  const takenAt = resolution.status === "taken" ? resolution.takenAt : null;
  return {
    ...dose,
    status: resolution.status,
    takenAt,
    timing: doseTiming(dose, takenAt),
    version: dose.version + 1,
  };
}

export function withDosesResolved(
  day: Today,
  doseIds: readonly string[],
  resolution: Resolution,
): Today {
  const ids = new Set(doseIds);
  const open = [...day.groups.flatMap(({ doses }) => doses), ...day.missed];
  const changed = open.filter(({ id }) => ids.has(id)).map((dose) => resolved(dose, resolution));
  if (changed.length === 0) return day;
  const groups = day.groups
    .map((group) => ({ ...group, doses: group.doses.filter(({ id }) => !ids.has(id)) }))
    .filter(({ doses }) => doses.length > 0);
  return {
    ...day,
    groups,
    missed: day.missed.filter(({ id }) => !ids.has(id)),
    done: [...day.done, ...changed.filter(({ localDue }) => localDue.startsWith(day.date))].sort(
      (a, b) => a.dueAt.localeCompare(b.dueAt),
    ),
    left: groups.reduce((count, { doses }) => count + doses.length, 0),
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

function phoneWallMoment(instant: string) {
  const at = new Date(instant);
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

export interface AsNeededTaken {
  readonly id: string;
  readonly medicineId: string;
  readonly amount: number;
  readonly takenAt: string;
}

export function withAsNeededTaken(day: Today, taken: AsNeededTaken): Today {
  if (day.timeZone === null || day.done.some(({ id }) => id === taken.id)) return day;
  const localDue = phoneWallMoment(taken.takenAt);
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
  return { ...day, done: [...day.done, dose].sort((a, b) => a.dueAt.localeCompare(b.dueAt)) };
}

export interface ResolvedDoses {
  readonly medicines: CachedChange<Medicines>;
  readonly days: readonly { readonly queryKey: QueryKey; readonly change: CachedChange<Today> }[];
}

interface StockDose {
  readonly medicineId: string;
  readonly amount: number;
}

export async function changeCachedDays(
  queryClient: QueryClient,
  change: (day: Today) => Today,
  stockDoses: readonly StockDose[] = [],
  undo = false,
): Promise<ResolvedDoses> {
  const amounts = new Map<string, number>();
  for (const { medicineId, amount } of stockDoses) {
    amounts.set(medicineId, (amounts.get(medicineId) ?? 0) + amount);
  }
  const medicines =
    amounts.size === 0
      ? startCachedChange(queryClient)
      : changeCachedQuery<Medicines>(queryClient, medicinesKey, (list) =>
          list.map((medicine) => {
            const amount = amounts.get(medicine.id);
            const { stock } = medicine;
            if (stock === null || amount === undefined) return medicine;
            const next = undo ? stock + amount : stock - Math.min(amount, Math.max(stock, 0));
            return { ...medicine, stock: Math.round(next * 1000) / 1000 };
          }),
        );
  const days = queryClient.getQueryCache().findAll({ queryKey: daysKey });
  const changes = days.map(async ({ queryKey }) => ({
    queryKey,
    change: await changeCachedQuery<Today>(queryClient, queryKey, change),
  }));
  return { medicines: await medicines, days: await Promise.all(changes) };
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
  return changeCachedDays(queryClient, (day) => withDosesResolved(day, doseIds, resolution), taken);
}

export function undoCachedDoses(queryClient: QueryClient, doseIds: readonly string[]) {
  const done = uniqueCachedDoses(queryClient, doseIds, (day) => day.done);
  const now = new Date().toISOString();
  return changeCachedDays(
    queryClient,
    (day) => {
      const undone = day.done.filter(({ id }) => doseIds.includes(id));
      if (!undone.length) return day;
      const groups = day.groups.map((group) => ({ ...group, doses: [...group.doses] }));
      const missed = [...day.missed];
      for (const dose of undone) {
        if (dose.source === "as_needed") continue;
        const isMissed = dose.missedAt !== null && dose.missedAt <= now;
        const reopened: Dose = {
          ...dose,
          status: isMissed ? "missed" : doseTiming(dose, now) === "late" ? "late" : "pending",
          takenAt: null,
          timing: null,
          snoozedUntil: null,
          version: dose.version + 1,
        };
        if (isMissed) {
          missed.push(reopened);
          continue;
        }
        const group = groups.find(({ dueAt }) => dueAt === dose.dueAt);
        if (group) group.doses.push(reopened);
        else groups.push({ dueAt: dose.dueAt, time: dose.localDue.slice(11), doses: [reopened] });
      }
      return {
        ...day,
        done: day.done.filter(({ id }) => !doseIds.includes(id)),
        groups: groups.sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
        missed: missed.sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
        left: groups.reduce((count, { doses }) => count + doses.length, 0),
      };
    },
    done.filter(({ status }) => status === "taken"),
    true,
  );
}

export function restoreCachedDoses(queryClient: QueryClient, resolved: ResolvedDoses | undefined) {
  for (const { queryKey, change } of resolved?.days ?? []) {
    restoreCachedQuery(queryClient, queryKey, change);
  }
  undoMedicinesChange(queryClient, resolved?.medicines);
}

export function placeDoseChanges(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  changes: DoseChanges,
) {
  placeMedicines(queryClient, before, changes.medicines);
}
