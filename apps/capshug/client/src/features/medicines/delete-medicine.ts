import type { Medicines } from "@capshug/contracts";
import { changeCachedQuery, changeOptions } from "@quintal/api/client";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { doseChange, deleteMedicineChange, medicinesKey } from "../../keys.ts";
import { changeCachedDays, restoreCachedDays, withDosesKept } from "../doses/resolved.ts";
import { forgetMedicine } from "./cached.ts";
import { reloadsWhenSettled, restoreMedicines } from "../../refresh.ts";

export function deleteMedicineMutationOptions(client: CapshugClient) {
  return changeOptions({
    ...deleteMedicineChange,
    ...reloadsWhenSettled,
    scope: doseChange.scope,
    mutationFn: (medicineId: string) => client.deleteMedicine(medicineId),
    onMutate: async (medicineId, { client: queryClient }) => {
      const [medicines, { days }] = await Promise.all([
        changeCachedQuery<Medicines>(queryClient, medicinesKey, (listed) =>
          listed.filter(({ id }) => id !== medicineId),
        ),
        changeCachedDays(queryClient, (day) =>
          withDosesKept(day, (dose) => dose.medicineId !== medicineId),
        ),
      ]);
      return { medicines, days };
    },
    onSuccess: (_nothing, medicineId, before, { client: queryClient }) =>
      forgetMedicine(queryClient, before?.medicines, medicineId),
    onError: (_error, _medicineId, before, { client: queryClient }) => {
      if (queryClient.isMutating(doseChange) === 0) restoreCachedDays(queryClient, before);
      restoreMedicines(queryClient, before?.medicines);
    },
  });
}

export const useDeleteMedicine = capshug.change(deleteMedicineMutationOptions);
