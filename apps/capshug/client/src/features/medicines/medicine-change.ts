import type { Medicine } from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import { medicineChange, placeMedicines, refreshAfterMedicineChange } from "./keys.ts";

export function medicineChangeOptions<Variables>(
  send: (variables: Variables) => Promise<Medicine>,
) {
  return mutationOptions({
    ...medicineChange,
    mutationFn: send,
    onMutate: (_variables: Variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (medicine: Medicine, _variables: Variables, before, { client: queryClient }) =>
      placeMedicines(queryClient, before, [medicine]),
    onSettled: async (_medicine, _error, _variables, _result, { client: queryClient }) =>
      refreshAfterMedicineChange(queryClient),
  });
}
