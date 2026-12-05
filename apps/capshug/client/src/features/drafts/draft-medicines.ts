import type { DraftMedicines } from "@capshug/contracts";
import { mutationOptions, useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";

export function draftMedicinesMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (input: DraftMedicines) => client.draftMedicines(input),
  });
}

export function useDraftMedicines() {
  return useMutation(draftMedicinesMutationOptions(useCapshugClient()));
}
