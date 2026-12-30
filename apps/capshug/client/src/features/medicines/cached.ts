import { inListOrder, type Medicine, type Medicines } from "@capshug/contracts";
import { changeCachedQuery, settleCachedQuery, type CachedChange } from "@quintal/api/client";
import type { QueryClient } from "@tanstack/react-query";
import { medicinesKey } from "../../keys.ts";
import { changesInFlight } from "../../refresh.ts";

export function changeCachedMedicine(
  queryClient: QueryClient,
  medicineId: string,
  change: (medicine: Medicine) => Medicine,
) {
  return changeCachedQuery<Medicines>(queryClient, medicinesKey, (medicines) =>
    inListOrder(
      medicines.map((medicine) => (medicine.id === medicineId ? change(medicine) : medicine)),
    ),
  );
}

function settleMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  change: (medicines: Medicines) => Medicines,
) {
  const medicines = queryClient.getQueryData<Medicines>(medicinesKey);
  if (medicines && changesInFlight(queryClient) <= 1) {
    settleCachedQuery(queryClient, medicinesKey, before, inListOrder(change(medicines)));
  }
}

export function placeMedicines(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  changed: readonly Medicine[],
) {
  const byId = new Map(changed.map((medicine) => [medicine.id, medicine]));
  settleMedicines(queryClient, before, (medicines) => {
    const known = new Set(medicines.map(({ id }) => id));
    return [
      ...medicines.map((medicine) => byId.get(medicine.id) ?? medicine),
      ...changed.filter(({ id }) => !known.has(id)),
    ];
  });
}

export function forgetMedicine(
  queryClient: QueryClient,
  before: CachedChange<Medicines> | undefined,
  medicineId: string,
) {
  settleMedicines(queryClient, before, (medicines) =>
    medicines.filter(({ id }) => id !== medicineId),
  );
}
