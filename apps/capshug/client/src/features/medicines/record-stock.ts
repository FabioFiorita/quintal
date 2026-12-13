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
  return medicineChangeOptions(
    ({ medicineId, movement }: RecordStockVariables) => client.recordStock(medicineId, movement),
    ({ medicineId, movement }) => ({
      medicineId,
      change: (medicine) => {
        const count =
          movement.kind === "adjust" ? movement.count : (medicine.stock ?? 0) + movement.quantity;
        const stock = Math.round(count * 1000) / 1000;
        return { ...medicine, stock, boxSize: medicine.boxSize ?? (stock > 0 ? stock : null) };
      },
    }),
  );
}

export function useRecordStock() {
  return useMutation(recordStockMutationOptions(useCapshugClient()));
}
