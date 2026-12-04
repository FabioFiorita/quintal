import {
  doseWindows,
  type Dose,
  type DoseChanges,
  type DoseTiming,
  type Today,
} from "@capshug/contracts";
import { changeCachedQuery, refreshAfterLastChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { placeMedicines, refreshMedicinesAndDays } from "../medicines/keys.ts";
import { daysKey, doseChange } from "./keys.ts";

const minute = 60_000;

function timingOf(dose: Dose, takenAt: string): DoseTiming | null {
  if (dose.source !== "schedule") return null;
  const minutes = (Date.parse(takenAt) - Date.parse(dose.dueAt)) / minute;
  if (minutes < -doseWindows.earlyBeforeMinutes) return "early";
  if (minutes > doseWindows.lateAfterMinutes) return "late";
  return "on_time";
}

export type Resolution = { status: "taken"; takenAt: string } | { status: "skipped" };

function resolved(dose: Dose, resolution: Resolution): Dose {
  const takenAt = resolution.status === "taken" ? resolution.takenAt : null;
  return {
    ...dose,
    status: resolution.status,
    takenAt,
    timing: takenAt === null ? null : timingOf(dose, takenAt),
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
    done: [...day.done, ...changed].sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    left: groups.reduce((count, { doses }) => count + doses.length, 0),
  };
}

export async function resolveCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  resolution: Resolution,
) {
  const days = queryClient.getQueryCache().findAll({ queryKey: daysKey });
  return Promise.all(
    days.map(({ queryKey }) =>
      changeCachedQuery<Today>(queryClient, queryKey, (day) =>
        withDosesResolved(day, doseIds, resolution),
      ).then(({ previous }) => ({ queryKey, previous })),
    ),
  );
}

export function restoreCachedDoses(
  queryClient: QueryClient,
  snapshots: readonly { queryKey: readonly unknown[]; previous?: Today }[] | undefined,
) {
  for (const { queryKey, previous } of snapshots ?? []) {
    if (previous !== undefined) queryClient.setQueryData(queryKey, previous);
  }
}

export function placeDoseChanges(queryClient: QueryClient, changes: DoseChanges) {
  placeMedicines(queryClient, changes.medicines);
}

export function refreshAfterDoseChange(queryClient: QueryClient) {
  return refreshAfterLastChange(queryClient, doseChange.mutationKey, () =>
    refreshMedicinesAndDays(queryClient),
  );
}
