import { capshug } from "../../product.ts";
import { medicineInfoKey } from "../../keys.ts";

export const [, useMedicineInfo] = capshug.query(medicineInfoKey, (client, signal, medicineId) =>
  client.medicineInfo(medicineId, signal),
);
