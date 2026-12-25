import type { LegacyImportReceipt } from "./schemas.ts";

export const basicMedicineLimit = 2;

export function hasImportedMedicines(
  receipt: Pick<LegacyImportReceipt, "medicinesCount"> | null | undefined,
) {
  return (receipt?.medicinesCount ?? 0) > 0;
}

export function hasBasicTracking(
  receipt: Pick<LegacyImportReceipt, "medicinesCount"> | null | undefined,
  nonArchived: number,
) {
  return hasImportedMedicines(receipt) && nonArchived <= basicMedicineLimit;
}
