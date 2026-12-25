import type { EditRefill } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { medicineChangeOptions } from "../medicines/medicine-change.ts";

export interface EditRefillVariables {
  readonly refillId: string;
  readonly changes: EditRefill;
}

export function editRefillMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(({ refillId, changes }: EditRefillVariables) =>
    client.editRefill(refillId, changes),
  );
}

export const useEditRefill = capshug.change(editRefillMutationOptions);
