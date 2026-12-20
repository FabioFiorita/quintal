import type { Medicines } from "@capshug/contracts";
import type { CachedChange } from "@quintal/api/client";
import { queryOptions, useIsMutating, useMutationState, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { deleteMedicineChange, medicineChange, medicinesKey } from "./keys.ts";

export function medicinesQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: medicinesKey,
    queryFn: ({ signal }) => client.listMedicines(signal),
  });
}

function useMedicineReads() {
  const doses = useIsMutating(doseChange);
  const medicines = useIsMutating(medicineChange);
  const refresh = doses + medicines === 0;
  return {
    ...medicinesQueryOptions(useCapshugClient()),
    refetchOnMount: refresh,
    refetchOnReconnect: refresh,
    refetchOnWindowFocus: refresh,
  };
}

export function useMedicines() {
  return useQuery(useMedicineReads());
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
    ...useMedicineReads(),
    select: (medicines) => medicines.find(({ id }) => id === medicineId) ?? beingDeleted,
  });
}
