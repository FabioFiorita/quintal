import type { Medicines } from "@capshug/contracts";
import type { CachedChange } from "@quintal/api/client";
import { useMutationState, useQuery } from "@tanstack/react-query";
import { capshug, useCapshugClient } from "../../product.ts";
import { deleteMedicineChange, medicinesKey } from "../../keys.ts";

export const [medicinesQueryOptions, useMedicines] = capshug.query(medicinesKey, (client, signal) =>
  client.listMedicines(signal),
);

function useMedicineBeingDeleted(medicineId: string) {
  const [medicine] = useMutationState({
    filters: {
      mutationKey: deleteMedicineChange.mutationKey,
      status: "pending",
      predicate: ({ state }) => state.variables === medicineId,
    },
    select: ({ state }) => {
      const before = state.context as { medicines: CachedChange<Medicines> } | undefined;
      return before?.medicines.previous?.find(({ id }) => id === medicineId);
    },
  });
  return medicine;
}

export function useMedicine(medicineId: string) {
  const beingDeleted = useMedicineBeingDeleted(medicineId);
  return useQuery({
    ...medicinesQueryOptions(useCapshugClient()),
    select: (medicines) => medicines.find(({ id }) => id === medicineId) ?? beingDeleted,
  });
}
