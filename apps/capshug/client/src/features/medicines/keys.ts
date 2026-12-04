import type { Medicine, Medicines } from "@capshug/contracts";
import {
  changeCachedQuery,
  refreshAfterLastChange,
  settleCachedQuery,
  type CachedChange,
} from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { daysKey } from "../doses/keys.ts";

export const medicinesKey = ["capshug", "medicines"] as const;

export const medicineChange = { mutationKey: ["capshug", "medicine-change"] } as const;

export type MedicinesBeforeChange = CachedChange<Medicines>;

export function medicinesBeforeChange(queryClient: QueryClient): Promise<MedicinesBeforeChange> {
  return changeCachedQuery<Medicines>(queryClient, medicinesKey, (medicines) => medicines);
}

function settleMedicines(
  queryClient: QueryClient,
  before: MedicinesBeforeChange | undefined,
  change: (medicines: Medicines) => Medicines,
) {
  const medicines = queryClient.getQueryData<Medicines>(medicinesKey);
  if (medicines) settleCachedQuery(queryClient, medicinesKey, before, change(medicines));
}

export function placeMedicines(
  queryClient: QueryClient,
  before: MedicinesBeforeChange | undefined,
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
  before: MedicinesBeforeChange | undefined,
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
  ]);
}

export function refreshAfterMedicineChange(queryClient: QueryClient) {
  return refreshAfterLastChange(queryClient, medicineChange.mutationKey, () =>
    refreshMedicinesAndDays(queryClient),
  );
}
