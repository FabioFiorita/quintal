import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export function archiveMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((medicineId: string) => client.archiveMedicine(medicineId));
}

export function restoreMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((medicineId: string) => client.restoreMedicine(medicineId));
}

export function useArchiveMedicine() {
  return useMutation(archiveMedicineMutationOptions(useCapshugClient()));
}

export function useRestoreMedicine() {
  return useMutation(restoreMedicineMutationOptions(useCapshugClient()));
}
