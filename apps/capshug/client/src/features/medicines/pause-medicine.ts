import type { Medicine } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface PauseMedicineVariables {
  readonly medicineId: string;
  readonly until: string | null;
}

function paused(until: string | null) {
  return (medicine: Medicine): Medicine => ({
    ...medicine,
    status: "paused",
    pause: { startsAt: medicine.pause?.startsAt ?? new Date().toISOString(), endsAt: until },
    nextDoseAt: null,
  });
}

function resumed(medicine: Medicine): Medicine {
  return { ...medicine, status: "active", pause: null };
}

export function pauseMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    ({ medicineId, until }: PauseMedicineVariables) => client.pauseMedicine(medicineId, { until }),
    ({ medicineId, until }) => ({ medicineId, change: paused(until) }),
  );
}

export function resumeMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (medicineId: string) => client.resumeMedicine(medicineId),
    (medicineId) => ({ medicineId, change: resumed }),
  );
}

export const usePauseMedicine = capshug.change(pauseMedicineMutationOptions);

export const useResumeMedicine = capshug.change(resumeMedicineMutationOptions);
