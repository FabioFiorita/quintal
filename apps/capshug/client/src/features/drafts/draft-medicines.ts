import type { MedicineSource } from "@capshug/contracts";
import type { AiPermission } from "@quintal/ai/client";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";

type AllowedSource = MedicineSource & { readonly permission: AiPermission };

export function draftMedicinesMutationOptions(client: CapshugClient, region?: string) {
  return mutationOptions({
    mutationFn: ({ permission, ...source }: AllowedSource) =>
      client.draftMedicines({ ...source, region }, permission),
  });
}

export const useDraftMedicines = capshug.change(draftMedicinesMutationOptions);
