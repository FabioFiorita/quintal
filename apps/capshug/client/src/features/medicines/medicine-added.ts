import type { CreatedVia, Medicine } from "@capshug/contracts";
import { hashKey, type MutationKey } from "@tanstack/react-query";
import { createMedicineChange } from "../../keys.ts";

const creating = hashKey(createMedicineChange.mutationKey);

export function addedMedicineVia(
  mutationKey: MutationKey | undefined,
  saved: unknown,
): CreatedVia | null {
  if (mutationKey === undefined || hashKey(mutationKey) !== creating) return null;
  return (saved as Medicine).createdVia;
}
