import type { MedicineSource } from "@capshug/contracts";
import type { AppleModel } from "@quintal/ai/apple";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { readMedicines } from "./read-medicines.ts";

export function draftMedicinesMutationOptions(
  client: CapshugClient,
  apple?: AppleModel,
  region?: string,
) {
  return mutationOptions({
    mutationFn: (source: MedicineSource) => readMedicines(client, apple, source, region),
  });
}

export function useDraftMedicines(apple?: AppleModel, region?: string) {
  return useMutation(draftMedicinesMutationOptions(useCapshugClient(), apple, region));
}
