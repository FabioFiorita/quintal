import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicinesKey } from "./keys.ts";

export function medicinesQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: medicinesKey,
    queryFn: ({ signal }) => client.listMedicines(signal),
  });
}

export function useMedicines() {
  return useQuery(medicinesQueryOptions(useCapshugClient()));
}

export function useMedicine(medicineId: string) {
  return useQuery({
    ...medicinesQueryOptions(useCapshugClient()),
    select: (medicines) => medicines.find(({ id }) => id === medicineId),
  });
}
