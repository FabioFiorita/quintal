import type { Medicine } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

function archived(medicine: Medicine): Medicine {
  return { ...medicine, status: "archived", pause: null, nextDoseAt: null };
}

function restored(medicine: Medicine): Medicine {
  return { ...medicine, status: "active" };
}

function archiveMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (medicineId: string) => client.archiveMedicine(medicineId),
    (medicineId) => ({ medicineId, change: archived }),
  );
}

function restoreMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (medicineId: string) => client.restoreMedicine(medicineId),
    (medicineId) => ({ medicineId, change: restored }),
  );
}

export const useArchiveMedicine = capshug.change(archiveMedicineMutationOptions);

export const useRestoreMedicine = capshug.change(restoreMedicineMutationOptions);
