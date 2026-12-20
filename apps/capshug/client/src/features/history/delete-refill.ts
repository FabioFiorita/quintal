import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "../medicines/medicine-change.ts";

function deleteRefillMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((refillId: string) => client.deleteRefill(refillId));
}

export function useDeleteRefill() {
  return useMutation(deleteRefillMutationOptions(useCapshugClient()));
}
