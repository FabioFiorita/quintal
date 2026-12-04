import type { Medicine, Medicines } from "@capshug/contracts";
import { refreshAfterLastChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { daysKey } from "../doses/keys.ts";

export const medicinesKey = ["capshug", "medicines"] as const;

export const medicineChange = { mutationKey: ["capshug", "medicine-change"] } as const;

export function placeMedicines(queryClient: QueryClient, changed: readonly Medicine[]) {
  const byId = new Map(changed.map((medicine) => [medicine.id, medicine]));
  queryClient.setQueryData<Medicines>(medicinesKey, (medicines) => {
    if (!medicines) return medicines;
    const known = new Set(medicines.map(({ id }) => id));
    return [
      ...medicines.map((medicine) => byId.get(medicine.id) ?? medicine),
      ...changed.filter(({ id }) => !known.has(id)),
    ];
  });
}

export function forgetMedicine(queryClient: QueryClient, medicineId: string) {
  queryClient.setQueryData<Medicines>(medicinesKey, (medicines) =>
    medicines?.filter(({ id }) => id !== medicineId),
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
