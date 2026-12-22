import type { Medicines } from "@capshug/contracts";
import type { CachedChange } from "@quintal/api/client";
import { queryOptions, useMutationState, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { deleteMedicineChange, medicinesKey } from "./keys.ts";

export function medicinesQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: medicinesKey,
    queryFn: ({ signal }) => client.listMedicines(signal),
  });
}

export function useMedicines() {
  return useQuery(medicinesQueryOptions(useCapshugClient()));
}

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
