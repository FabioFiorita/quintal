import { queryOptions, useIsMutating, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { doseChange } from "../doses/keys.ts";
import { medicineChange, medicinesKey } from "./keys.ts";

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

export function useMedicine(medicineId: string) {
  return useQuery({
    ...useMedicineReads(),
    select: (medicines) => medicines.find(({ id }) => id === medicineId),
  });
}
