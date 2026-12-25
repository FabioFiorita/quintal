import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { medicineChangeOptions } from "../medicines/medicine-change.ts";

function deleteRefillMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((refillId: string) => client.deleteRefill(refillId));
}

export const useDeleteRefill = capshug.change(deleteRefillMutationOptions);
