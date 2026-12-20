import { unitForForm, type Medicine, type UpdateMedicine } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface UpdateMedicineVariables {
  readonly medicineId: string;
  readonly changes: UpdateMedicine;
}

function updated({ version: _version, schedules: _schedules, ...changes }: UpdateMedicine) {
  return (medicine: Medicine): Medicine => {
    const defined = Object.entries(changes).filter(([, value]) => value !== undefined);
    const next: Medicine = { ...medicine, ...Object.fromEntries(defined) };
    return { ...next, unit: changes.unit ?? unitForForm(next.form, medicine.unit) };
  };
}

export function updateMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    ({ medicineId, changes }: UpdateMedicineVariables) =>
      client.updateMedicine(medicineId, changes),
    ({ medicineId, changes }) => ({ medicineId, change: updated(changes) }),
  );
}

export function useUpdateMedicine() {
  return useMutation(updateMedicineMutationOptions(useCapshugClient()));
}
