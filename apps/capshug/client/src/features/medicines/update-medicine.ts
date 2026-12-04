import type { UpdateMedicine } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface UpdateMedicineVariables {
  readonly medicineId: string;
  readonly changes: UpdateMedicine;
}

export function updateMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(({ medicineId, changes }: UpdateMedicineVariables) =>
    client.updateMedicine(medicineId, changes),
  );
}

export function useUpdateMedicine() {
  return useMutation(updateMedicineMutationOptions(useCapshugClient()));
}
