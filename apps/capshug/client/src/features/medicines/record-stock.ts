import type { StockMovementInput } from "@capshug/contracts";
import { useMutation } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { medicineChangeOptions } from "./medicine-change.ts";

export interface RecordStockVariables {
  readonly medicineId: string;
  readonly movement: StockMovementInput;
}

export function recordStockMutationOptions(client: CapshugClient) {
  return medicineChangeOptions(({ medicineId, movement }: RecordStockVariables) =>
    client.recordStock(medicineId, movement),
  );
}

export function useRecordStock() {
  return useMutation(recordStockMutationOptions(useCapshugClient()));
}
