import type { MedicineSource } from "@capshug/contracts";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";

export function draftMedicinesMutationOptions(client: CapshugClient, region?: string) {
  return mutationOptions({
    mutationFn: (source: MedicineSource) => client.draftMedicines({ ...source, region }),
  });
}

export const useDraftMedicines = capshug.change(draftMedicinesMutationOptions);
