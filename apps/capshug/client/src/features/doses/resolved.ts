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
import { daysKey, doseChange } from "./keys.ts";

export type Resolution = { status: "taken"; takenAt: string } | { status: "skipped" };

function resolved(dose: Dose, resolution: Resolution): Dose {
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

export function withoutMedicine(day: Today, medicineId: string): Today {
  const kept = (dose: Dose) => dose.medicineId !== medicineId;
  const groups = day.groups
    .map((group) => ({ ...group, doses: group.doses.filter(kept) }))
    .filter(({ doses }) => doses.length > 0);
  return {
    ...day,
    groups,
    missed: day.missed.filter(kept),
    done: day.done.filter(kept),
    left: groups.reduce((count, { doses }) => count + doses.length, 0),
  };
}

export interface ResolvedDoses {
  readonly medicines: CachedChange<Medicines>;
  readonly days: readonly { readonly queryKey: QueryKey; readonly change: CachedChange<Today> }[];
}

export interface UndoRestore {
  readonly recording: Promise<DoseChanges>;
  readonly date: string;
  readonly doses: readonly Dose[];
}

const lastDeductions = new WeakMap<QueryClient, Map<string, number>>();

interface StockDose {
  readonly id: string;
  readonly medicineId: string;
  readonly amount: number;
}

export async function changeCachedDays(
  queryClient: QueryClient,
  change: (day: Today) => Today,
  stockDoses: readonly StockDose[] = [],
  undo = false,
): Promise<ResolvedDoses> {
  const deductions =
    (undo ? lastDeductions.get(queryClient) : undefined) ?? new Map<string, number>();
  if (!undo && stockDoses.length) lastDeductions.set(queryClient, deductions);
  const medicines =
    stockDoses.length === 0
      ? startCachedChange(queryClient)
      : changeCachedQuery<Medicines>(queryClient, medicinesKey, (list) =>
          list.map((medicine) => {
            if (medicine.stock === null) return medicine;
            let stock = medicine.stock;
            for (const dose of stockDoses) {
              if (dose.medicineId !== medicine.id) continue;
              if (undo) {
                stock += deductions.get(dose.id) ?? 0;
              } else {
                const used = Math.min(dose.amount, Math.max(stock, 0));
                deductions.set(dose.id, used);
                stock -= used;
              }
            }
            return stock === medicine.stock
              ? medicine
              : { ...medicine, stock: Math.round(stock * 1000) / 1000 };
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

export function undoCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  restore?: UndoRestore,
) {
  const done = restore?.doses ?? uniqueCachedDoses(queryClient, doseIds, (day) => day.done);
  const now = new Date().toISOString();
  return changeCachedDays(
    queryClient,
    (day) => {
      const undone = day.done.filter(({ id }) => doseIds.includes(id));
      if (restore?.date === day.date) {
        const visible = new Set(
          [...day.done, ...day.missed, ...day.groups.flatMap((group) => group.doses)].map(
            (dose) => dose.id,
          ),
        );
        undone.push(...restore.doses.filter((dose) => !visible.has(dose.id)));
      }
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

export function restoreCachedDays(
  queryClient: QueryClient,
  changed: Pick<ResolvedDoses, "days"> | undefined,
) {
  for (const { queryKey, change } of changed?.days ?? []) {
    restoreCachedQuery(queryClient, queryKey, change);
  }
}

export function restoreCachedDoses(queryClient: QueryClient, resolved: ResolvedDoses | undefined) {
  if (queryClient.isMutating(doseChange) > 1) {
    undoMedicinesChange(queryClient, undefined);
    return;
  }
  restoreCachedDays(queryClient, resolved);
  undoMedicinesChange(queryClient, resolved?.medicines);
}

export function placeDoseChanges(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  changes: DoseChanges,
) {
  placeMedicines(queryClient, before, changes.medicines);
}
