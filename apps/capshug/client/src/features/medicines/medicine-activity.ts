import { capshug } from "../../product.ts";
import { medicineActivityKey } from "../../keys.ts";

export const [medicineActivityQueryOptions, useMedicineActivity] = capshug.query(
  medicineActivityKey,
  (client, signal, medicineId) => client.medicineActivity(medicineId, signal),
);
