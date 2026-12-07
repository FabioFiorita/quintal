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
import { placeMedicines, undoMedicinesChange } from "../medicines/keys.ts";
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

export async function changeCachedDays(
  queryClient: QueryClient,
  change: (day: Today) => Today,
): Promise<ResolvedDoses> {
  const medicines = startCachedChange(queryClient);
  const days = queryClient.getQueryCache().findAll({ queryKey: daysKey });
  return {
    medicines,
    days: await Promise.all(
      days.map(async ({ queryKey }) => ({
        queryKey,
        change: await changeCachedQuery<Today>(queryClient, queryKey, change),
      })),
    ),
  };
}

export function resolveCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  resolution: Resolution,
): Promise<ResolvedDoses> {
  return changeCachedDays(queryClient, (day) => withDosesResolved(day, doseIds, resolution));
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
