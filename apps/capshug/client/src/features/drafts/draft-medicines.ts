import type { MedicineSource } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function draftMedicinesMutationOptions(client: CapshugClient, region?: string) {
  return mutationOptions({
    mutationFn: (source: MedicineSource) => client.draftMedicines({ ...source, region }),
  });
}

export function useDraftMedicines(region?: string) {
  return useMutation(draftMedicinesMutationOptions(useCapshugClient(), region));
}
