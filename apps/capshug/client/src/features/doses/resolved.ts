import {
  doseWindows,
  type Dose,
  type DoseChanges,
  type DoseTiming,
  type Today,
} from "@capshug/contracts";
import {
  changeCachedQuery,
  refreshAfterLastChange,
  restoreCachedQuery,
  type CachedChange,
} from "@quintal/api/client";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import {
  medicinesBeforeChange,
  placeMedicines,
  refreshMedicinesAndDays,
  type MedicinesBeforeChange,
} from "../medicines/keys.ts";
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

export interface ResolvedDoses {
  readonly medicines: MedicinesBeforeChange;
  readonly days: readonly { readonly queryKey: QueryKey; readonly change: CachedChange<Today> }[];
}

export async function resolveCachedDoses(
  queryClient: QueryClient,
  doseIds: readonly string[],
  resolution: Resolution,
): Promise<ResolvedDoses> {
  const medicines = await medicinesBeforeChange(queryClient);
  const days = queryClient.getQueryCache().findAll({ queryKey: daysKey });
  return {
    medicines,
    days: await Promise.all(
      days.map(async ({ queryKey }) => ({
        queryKey,
        change: await changeCachedQuery<Today>(queryClient, queryKey, (day) =>
          withDosesResolved(day, doseIds, resolution),
        ),
      })),
    ),
  };
}

export function restoreCachedDoses(queryClient: QueryClient, resolved: ResolvedDoses | undefined) {
  for (const { queryKey, change } of resolved?.days ?? []) {
    restoreCachedQuery(queryClient, queryKey, change);
  }
}

export function placeDoseChanges(
  queryClient: QueryClient,
  before: MedicinesBeforeChange | undefined,
  changes: DoseChanges,
) {
  placeMedicines(queryClient, before, changes.medicines);
}

export function refreshAfterDoseChange(queryClient: QueryClient) {
  return refreshAfterLastChange(queryClient, doseChange.mutationKey, () =>
    refreshMedicinesAndDays(queryClient),
  );
}
