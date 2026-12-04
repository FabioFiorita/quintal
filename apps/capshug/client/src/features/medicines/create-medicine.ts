import type { CreateMedicine } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export function createMedicineMutationOptions(client: CapshugClient) {
  return medicineChangeOptions((input: CreateMedicine) => client.createMedicine(input));
}

export function useCreateMedicine() {
  return useMutation(createMedicineMutationOptions(useCapshugClient()));
}
