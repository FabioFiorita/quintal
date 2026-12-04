import type { Medicine } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import { medicineChange, placeMedicines, refreshAfterMedicineChange } from "./keys.ts";

export function medicineChangeOptions<Variables>(
  send: (variables: Variables) => Promise<Medicine>,
) {
  return mutationOptions({
    ...medicineChange,
    mutationFn: send,
    onSuccess: (medicine: Medicine, _variables: Variables, _result, { client: queryClient }) =>
      placeMedicines(queryClient, [medicine]),
    onSettled: async (_medicine, _error, _variables, _result, { client: queryClient }) =>
      refreshAfterMedicineChange(queryClient),
  });
}
