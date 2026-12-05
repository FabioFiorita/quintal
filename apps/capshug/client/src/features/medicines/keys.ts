import type { Medicine, Medicines } from "@capshug/contracts";
import { refreshAfterLastChange, settleCachedQuery, type CachedChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { achievementsKey } from "../achievements/keys.ts";
import { daysKey } from "../doses/keys.ts";
import { historiesKey } from "../history/keys.ts";
import { reportsKey } from "../reports/keys.ts";

export const medicinesKey = ["capshug", "medicines"] as const;

export const medicineInfoKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "info"] as const;

export const medicineActivityKey = (medicineId: string) =>
  [...medicinesKey, medicineId, "activity"] as const;

export const medicineChange = { mutationKey: ["capshug", "medicine-change"] } as const;

function settleMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  change: (medicines: Medicines) => Medicines,
) {
  const medicines = queryClient.getQueryData<Medicines>(medicinesKey);
  if (medicines) settleCachedQuery(queryClient, medicinesKey, before, change(medicines));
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

export function refreshMedicinesAndDays(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: medicinesKey }),
    queryClient.invalidateQueries({ queryKey: daysKey }),
    queryClient.invalidateQueries({ queryKey: historiesKey }),
    queryClient.invalidateQueries({ queryKey: reportsKey }),
    queryClient.invalidateQueries({ queryKey: achievementsKey }),
  ]);
}

export function refreshAfterMedicineChange(queryClient: QueryClient) {
  return refreshAfterLastChange(queryClient, medicineChange.mutationKey, () =>
    refreshMedicinesAndDays(queryClient),
  );
}
