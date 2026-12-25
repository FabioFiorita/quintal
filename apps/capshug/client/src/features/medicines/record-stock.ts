import { toThousandths } from "@quintal/api/contracts/rules";
import type { StockMovementInput } from "@capshug/contracts";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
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
        const stock = toThousandths(count);
        return { ...medicine, stock, boxSize: medicine.boxSize ?? (stock > 0 ? stock : null) };
      },
    }),
  );
}

export const useRecordStock = capshug.change(recordStockMutationOptions);
