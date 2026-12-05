import type { Medicine } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

function archived(medicine: Medicine): Medicine {
  return { ...medicine, status: "archived", pause: null, nextDoseAt: null };
}

function restored(medicine: Medicine): Medicine {
  return { ...medicine, status: "active" };
}

export function archiveMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (medicineId: string) => client.archiveMedicine(medicineId),
    (medicineId) => ({ medicineId, change: archived }),
  );
}

export function restoreMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (medicineId: string) => client.restoreMedicine(medicineId),
    (medicineId) => ({ medicineId, change: restored }),
  );
}

export function useArchiveMedicine() {
  return useMutation(archiveMedicineMutationOptions(useCapshugClient()));
}

export function useRestoreMedicine() {
  return useMutation(restoreMedicineMutationOptions(useCapshugClient()));
}
