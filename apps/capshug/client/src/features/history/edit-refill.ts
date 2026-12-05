import type { EditRefill } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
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

export function useEditRefill() {
  return useMutation(editRefillMutationOptions(useCapshugClient()));
}
