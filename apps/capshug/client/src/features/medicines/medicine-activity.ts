import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineActivityKey } from "./keys.ts";

export function medicineActivityQueryOptions(client: CapshugClient, medicineId: string) {
  return queryOptions({
    queryKey: medicineActivityKey(medicineId),
    queryFn: ({ signal }) => client.medicineActivity(medicineId, signal),
  });
}

export function useMedicineActivity(medicineId: string) {
  return useQuery(medicineActivityQueryOptions(useCapshugClient(), medicineId));
}
