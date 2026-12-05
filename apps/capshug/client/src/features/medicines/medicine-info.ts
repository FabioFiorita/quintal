import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineInfoKey } from "./keys.ts";

export function medicineInfoQueryOptions(client: CapshugClient, medicineId: string) {
  return queryOptions({
    queryKey: medicineInfoKey(medicineId),
    queryFn: ({ signal }) => client.medicineInfo(medicineId, signal),
  });
}

export function useMedicineInfo(medicineId: string) {
  return useQuery(medicineInfoQueryOptions(useCapshugClient(), medicineId));
}
