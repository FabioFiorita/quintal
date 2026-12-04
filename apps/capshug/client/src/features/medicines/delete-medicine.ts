import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { forgetMedicine, medicineChange, refreshAfterMedicineChange } from "./keys.ts";

export function deleteMedicineMutationOptions(client: CapshugClient) {
  return mutationOptions({
    ...medicineChange,
    mutationFn: (medicineId: string) => client.deleteMedicine(medicineId),
    onSuccess: (_nothing, medicineId, _result, { client: queryClient }) =>
      forgetMedicine(queryClient, medicineId),
    onSettled: async (_nothing, _error, _medicineId, _result, { client: queryClient }) =>
      refreshAfterMedicineChange(queryClient),
  });
}

export function useDeleteMedicine() {
  return useMutation(deleteMedicineMutationOptions(useCapshugClient()));
}
