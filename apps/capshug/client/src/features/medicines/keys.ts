import { inListOrder, type Medicine, type Medicines } from "@capshug/contracts";
import {
  changeCachedQuery,
  changesSending,
  restoreCachedQuery,
  settleCachedQuery,
  type CachedChange,
} from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { achievementsKey } from "../achievements/keys.ts";
import { daysKey, doseChange } from "../doses/keys.ts";
import { historiesKey } from "../history/keys.ts";
import { reportsKey } from "../reports/keys.ts";

export const medicinesKey = ["capshug", "medicines"] as const;

export const medicineInfoKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "info"] as const;

export const medicineActivityKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "activity"] as const;

export const catalogMedicinesKey = (name: string, region: string) =>
  ["capshug", "catalog-medicines", region, name] as const;

export const medicineChange = { mutationKey: ["capshug", "medicine-change"] } as const;
export const createMedicineChange = {
  mutationKey: [...medicineChange.mutationKey, "create"],
} as const;

export const deleteMedicineChange = {
  mutationKey: [...medicineChange.mutationKey, "delete"],
} as const;

function changesInFlight(queryClient: QueryClient) {
  return (
    changesSending(queryClient, doseChange.mutationKey) +
    changesSending(queryClient, medicineChange.mutationKey)
  );
}

const medicinesLeftStale = new WeakSet<QueryClient>();

export function changeCachedMedicine(
  queryClient: QueryClient,
  medicineId: string,
  change: (medicine: Medicine) => Medicine,
) {
  return changeCachedQuery<Medicines>(queryClient, medicinesKey, (medicines) =>
    inListOrder(
      medicines.map((medicine) => (medicine.id === medicineId ? change(medicine) : medicine)),
    ),
  );
}

function settleMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  change: (medicines: Medicines) => Medicines,
) {
  const loading = queryClient.isFetching({ queryKey: medicinesKey, exact: true }) > 0;
  if (loading || changesInFlight(queryClient) > 1) {
    medicinesLeftStale.add(queryClient);
    return;
  }
  const medicines = queryClient.getQueryData<Medicines>(medicinesKey);
  if (medicines) {
    settleCachedQuery(queryClient, medicinesKey, before, inListOrder(change(medicines)));
  }
}

export function placeMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  changed: readonly Medicine[],
) {
  const byId = new Map(changed.map((medicine) => [medicine.id, medicine]));
  settleMedicines(queryClient, before, (medicines) => {
    const known = new Set(medicines.map(({ id }) => id));
    return [
      ...medicines.map((medicine) => byId.get(medicine.id) ?? medicine),
      ...changed.filter(({ id }) => !known.has(id)),
    ];
  });
}

export function forgetMedicine(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  medicineId: string,
) {
  settleMedicines(queryClient, before, (medicines) =>
    medicines.filter(({ id }) => id !== medicineId),
  );
}

export function undoMedicinesChange(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
) {
  restoreCachedQuery(queryClient, medicinesKey, before);
  medicinesLeftStale.add(queryClient);
}

export function refreshMedicinesAndDays(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: medicinesKey }),
    queryClient.invalidateQueries({ queryKey: daysKey }),
    queryClient.invalidateQueries({ queryKey: historiesKey }),
    queryClient.invalidateQueries({ queryKey: reportsKey }),
    queryClient.invalidateQueries({ queryKey: achievementsKey }),
  ]);
}

function refreshWhatChangesAffect(queryClient: QueryClient) {
  const medicinesStale = medicinesLeftStale.delete(queryClient);
  return Promise.all([
    medicinesStale && queryClient.invalidateQueries({ queryKey: medicinesKey, exact: true }),
    queryClient.invalidateQueries({
      queryKey: medicinesKey,
      predicate: ({ queryKey }) => queryKey.length > medicinesKey.length,
    }),
    queryClient.invalidateQueries({ queryKey: daysKey }),
    queryClient.invalidateQueries({ queryKey: historiesKey }),
    queryClient.invalidateQueries({ queryKey: reportsKey }),
    queryClient.invalidateQueries({ queryKey: achievementsKey }),
  ]);
}

export function refreshAfterChangesElsewhere(queryClient: QueryClient) {
  if (changesInFlight(queryClient) > 0) return;
  return refreshMedicinesAndDays(queryClient);
}

export function refreshAfterChanges(queryClient: QueryClient) {
  if (changesInFlight(queryClient) > 1) return;
  return refreshWhatChangesAffect(queryClient);
}
