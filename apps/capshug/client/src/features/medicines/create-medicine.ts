import type { CreateMedicine } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { createMedicineChange } from "../../keys.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export function createMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(
    (input: CreateMedicine) => client.createMedicine(input),
    undefined,
    createMedicineChange,
  );
}

export const useCreateMedicine = capshug.change(createMedicineMutationOptions);
