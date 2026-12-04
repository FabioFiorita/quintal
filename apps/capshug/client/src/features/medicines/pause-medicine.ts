import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface PauseMedicineVariables {
  readonly medicineId: string;
  readonly until: string | null;
}

export function pauseMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(({ medicineId, until }: PauseMedicineVariables) =>
    client.pauseMedicine(medicineId, { until }),
  );
}

export function resumeMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((medicineId: string) => client.resumeMedicine(medicineId));
}

export function usePauseMedicine() {
  return useMutation(pauseMedicineMutationOptions(useCapshugClient()));
}

export function useResumeMedicine() {
  return useMutation(resumeMedicineMutationOptions(useCapshugClient()));
}
